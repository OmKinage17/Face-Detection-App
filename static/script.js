const imageInput = document.getElementById('imageInput');
const dropZone = document.getElementById('dropZone');
const fileName = document.getElementById('fileName');
const submitBtn = document.getElementById('submitBtn');
const imagePreview = document.getElementById('imagePreview');
const resultCanvas = document.getElementById('resultCanvas');
const loadingIndicator = document.getElementById('loadingIndicator');
const resultSummary = document.getElementById('resultSummary');
const errorMessage = document.getElementById('errorMessage');

let currentFile = null;

// Drag and drop handlers
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
});

['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
});

dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
});

// Click handlers
imageInput.addEventListener('change', function(e) {
    if (this.files.length > 0) {
        handleFile(this.files[0]);
    }
});

function handleFile(file) {
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file.');
        return;
    }

    currentFile = file;
    fileName.textContent = file.name;
    submitBtn.disabled = false;

    // Reset UI
    hideElements([loadingIndicator, resultSummary, errorMessage]);
    resultCanvas.classList.add('hidden');
    resultCanvas.getContext('2d').clearRect(0, 0, resultCanvas.width, resultCanvas.height);

    // Show preview
    const reader = new FileReader();
    reader.onload = function(e) {
        imagePreview.src = e.target.result;
        imagePreview.classList.remove('hidden');
        imagePreview.onload = () => {
             // Set canvas internal dimensions to match image natural dimensions
             resultCanvas.width = imagePreview.naturalWidth;
             resultCanvas.height = imagePreview.naturalHeight;
        };
    };
    reader.readAsDataURL(file);
}

submitBtn.addEventListener('click', async () => {
    if (!currentFile) return;

    // UI Updates
    submitBtn.disabled = true;
    hideElements([resultSummary, errorMessage]);
    loadingIndicator.classList.remove('hidden');
    
    // Clear previous drawings but keep canvas ready
    const ctx = resultCanvas.getContext('2d');
    ctx.clearRect(0, 0, resultCanvas.width, resultCanvas.height);
    resultCanvas.classList.add('hidden');

    const formData = new FormData();
    formData.append('image', currentFile);

    try {
        const response = await fetch('/predict', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Server responded with an error');
        }

        loadingIndicator.classList.add('hidden');
        
        if (data.count === 0) {
            showError('No face detected in the image.');
        } else {
            drawResults(data.faces);
            showSummary(data.count);
        }
        
    } catch (error) {
        loadingIndicator.classList.add('hidden');
        showError(error.message);
    } finally {
        submitBtn.disabled = false;
    }
});

function drawResults(faces) {
    resultCanvas.classList.remove('hidden');
    const ctx = resultCanvas.getContext('2d');
    
    // Use the natural dimensions of the image 
    const scaleX = 1; // Since we set canvas dimensions identical to natural dimensions
    const scaleY = 1;

    // To handle font scaling with image sizes properly
    const textSize = Math.max(14, Math.min(resultCanvas.width / 30, 48));
    ctx.font = `bold ${textSize}px Inter, sans-serif`;
    ctx.textBaseline = 'top';

    faces.forEach(face => {
        const box = face.box;
        const x = box.x * scaleX;
        const y = box.y * scaleY;
        const w = box.width * scaleX;
        const h = box.height * scaleY;
        
        // Define colors based on gender
        const isMale = face.gender.toLowerCase() === 'man' || face.gender.toLowerCase() === 'male';
        const isFemale = face.gender.toLowerCase() === 'woman' || face.gender.toLowerCase() === 'female';
        
        let color = '#10b981'; // Default green
        if (isMale) color = '#3b82f6'; // Blue for male
        if (isFemale) color = '#ec4899'; // Pink for female

        // Draw bounding box
        const lineWidth = Math.max(2, Math.min(resultCanvas.width / 200, 10));
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.stroke();

        // Draw label
        const displayGender = isMale ? "Male" : (isFemale ? "Female" : face.gender);
        const padding = textSize * 0.4;
        
        // Measure text for background
        const textMetrics = ctx.measureText(displayGender);
        const textWidth = textMetrics.width;
        const textHeight = textSize;
        
        // Draw background for label
        ctx.fillStyle = color;
        ctx.fillRect(x, Math.max(0, y - textHeight - padding * 2), textWidth + padding * 2, textHeight + padding * 2);
        
        // Draw text
        ctx.fillStyle = '#ffffff';
        ctx.fillText(displayGender, x + padding, Math.max(0, y - textHeight - padding));
    });
}

function showSummary(count) {
    resultSummary.textContent = `Successfully detected ${count} face${count > 1 ? 's' : ''}`;
    resultSummary.classList.remove('hidden');
}

function showError(msg) {
    errorMessage.textContent = msg;
    errorMessage.classList.remove('hidden');
}

function hideElements(elements) {
    elements.forEach(el => el.classList.add('hidden'));
}

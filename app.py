import os
import cv2
import numpy as np
from flask import Flask, request, jsonify, render_template
from deepface import DeepFace

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    if 'image' not in request.files:
        return jsonify({'error': 'No image part in the request'}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'No selected image'}), 400

    if file:
        try:
            # Read image to numpy array
            in_memory_file = file.read()
            nparr = np.frombuffer(in_memory_file, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

            if img is None:
                return jsonify({'error': 'Invalid image format'}), 400

            # Analyze the image using DeepFace
            # enforce_detection=True throws an exception if no face is detected
            results = DeepFace.analyze(img_path=img, actions=['gender'], enforce_detection=True)
            
            # DeepFace.analyze can return a dict (single face) or a list of dicts (multiple faces)
            if not isinstance(results, list):
                results = [results]

            faces = []
            for face in results:
                # get region
                region = face.get('region', {})
                # get dominant gender
                gender = face.get('dominant_gender', 'Unknown')
                
                faces.append({
                    'box': {
                        'x': region.get('x', 0),
                        'y': region.get('y', 0),
                        'width': region.get('w', 0),
                        'height': region.get('h', 0)
                    },
                    'gender': gender
                })

            return jsonify({
                'faces': faces,
                'count': len(faces)
            })

        except ValueError as e:
            if "Face could not be detected" in str(e):
                return jsonify({'error': 'No face detected in the image', 'faces': [], 'count': 0}), 200
            return jsonify({'error': str(e)}), 400
        except Exception as e:
            return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)

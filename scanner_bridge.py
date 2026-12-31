import subprocess, tempfile, os
from flask import Flask, send_file, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

@app.route('/scan', methods=['POST'])
def scan_page():
    out_path = os.path.join(tempfile.gettempdir(), 'omr_scan.png')
    try:
        # macOS / Linux (requires `brew install sane-backends` on Mac):
        subprocess.run([
            'scanimage', '--format=png', '--mode=Gray', '--resolution=200',
            '-o', out_path
        ], check=True)
        return send_file(out_path, mimetype='image/png')
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5005)

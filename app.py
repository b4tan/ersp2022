from flask import Flask, request, render_template, send_file, jsonify
from flask_login import LoginManager, login_user, login_required, current_user
from io import BytesIO
from base64 import b64encode
from hashlib import sha256
from werkzeug.utils import secure_filename
import logging
from zipfile import ZipFile
import fitz
import csv
import os
import database
import model

app = Flask(__name__)
app.logger.setLevel(logging.DEBUG)
app.config['SECRET_KEY'] = os.urandom(12).hex()

login_manager = LoginManager()
login_manager.init_app(app)

@login_manager.user_loader
def load_user(user_id):
    return database.findUser(user_id)

# Models will be stored in instance foler
MODELS_DIR = os.path.join(app.instance_path, 'models')
if not os.path.exists(MODELS_DIR):
    os.makedirs(MODELS_DIR)
BASE_ROBERTA = 'deepset/roberta-base-squad2'
BASE_IMPIRA = 'impira/layoutlm-document-qa'

class PDF:
    def __init__(self, fn, byt, con, bbx, ps):
        self.filename = fn
        self.bytes = byt
        self.context = con
        self.bbox = bbx
        self.page_size = ps

class Session:
    def __init__(self, session_id):
        self.session_id = session_id
        self.pdfs = []
        self.model = None
        self.tokenizer = None
    def add_pdf(self, pdf):
        self.pdfs.append(pdf)
    def len_pdfs(self):
        return len(self.pdfs)
    def add_model(self, architecture):
        if architecture == 'roberta':
            # self.model, self.tokenizer = model.load_model('roberta', BASE_ROBERTA)
            pass
        elif architecture == 'impira':
            # self.model, self.tokenizer = model.load_model('impira', BASE_IMPIRA)
            pass
        raise Exception('Invalid architecture!')

# Global dict
session_dict = {}

@app.after_request
def disable_caching(response):
    response.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '0'
    return response

@app.route('/login', methods=['GET', 'POST'])
def login():
    # Render Page
    if request.method == 'GET':
        return render_template('login.html')
    
    # Login User
    if request.form.get('type') == 'login':
        user = database.findUser(request.form.get('username'))
        print(f"USER {user}", flush=True)
        if user is None:
            return error('User could not be logged in!')
        if user.password != request.form.get('password'):
            return error('User could not be logged in!')
        print(f"Logging in {user.username}", flush=True)
        login_user(user)
        return success('User logged in!')

    # Create Account
    if request.form.get('type') == 'register':
        created = database.createUser(request.form.get('username'), request.form.get('password'))
        if success:
            return success('User logged in!')
        return error('User could not be logged in!')

@app.route('/')
@login_required
def index():
    print(f"User: {current_user.username}", flush=True)
    return render_template('home.html')

@app.route('/upload_page')
def upload_page():
    return render_template('annotate/upload_page.html')

@app.route('/annotate', methods=['GET','POST'])
def upload():
    if request.method == 'GET':
        return render_template('annotate/annotate_page.html')
    
    # Dummy login
    # Session_id would be stored in flask session (cookies)
    curr_session_id = 'dummy_session'
    session_dict[curr_session_id] = Session(curr_session_id)

    # PDFs needed to get bbox
    file = request.files['pdfs']
    filename = secure_filename(file.filename)

    # Saves one or more PDFs to global dict
    bad_pdf_msg = ""
    if filename.endswith('.pdf'):
        file_bytes = file.read()
        file.close()
        cont, bb, ps = context_bbox_ps(file_bytes)
        if len(cont) == 0:
            return error('Cannot read that PDF!')
        session_dict[curr_session_id].add_pdf(PDF(filename, file_bytes, cont, bb, ps))
        return success(f'{bad_pdf_msg}')

    elif filename.endswith('.zip'):
        with ZipFile(file, 'r') as input_zip:
            for subfile in [x for x in input_zip.namelist() if '__MACOSX/' not in x]:
                if subfile.endswith('.pdf'):
                    with input_zip.open(subfile) as curr_pdf:
                        file_bytes = curr_pdf.read()
                        cont, bb, ps = context_bbox_ps(file_bytes)
                        if len(cont) == 0:
                            bad_pdf_msg += f'{secure_filename(subfile)}'
                        else:
                            session_dict[curr_session_id].add_pdf(PDF(secure_filename(subfile), file_bytes, cont, bb, ps))
                else:
                    bad_pdf_msg += f'{subfile}'
        # Whole ZIP broken
        if not session_dict[curr_session_id].len_pdfs():
            return error('Cannot read any files in ZIP!')
        return success(f'{bad_pdf_msg}')
    
    return error('Incorrect file type!')

@app.route('/annotate/<int:index>', methods=['GET', 'POST'])
def annotate(index):
    if request.method == 'GET':
        if 0 <= index < session_dict['dummy_session'].len_pdfs():
            pdf = session_dict['dummy_session'].pdfs[index]
            hash = sha256(pdf.bytes + pdf.filename.encode('utf-8')).hexdigest()
            response = database.findPdfHash(hash)
            response['filename'] = pdf.filename
            response['pdf_bytes'] = b64encode(pdf.bytes).decode('utf-8')
            return jsonify(response), 200
        return error("PDF doesn't exist!")
    
    # POST
    curr_session_id = 'dummy_session'

    # Nones are temporary
    saved = database.saveAnnotations(
        session_id=curr_session_id,
        con=session_dict[curr_session_id].pdfs[index].context,
        que=None,
        ans=None,
        bbx=session_dict[curr_session_id].pdfs[index].bbox,
        ps=session_dict[curr_session_id].pdfs[index].page_size
    )
    if saved:
        database.incrementNumDocs(curr_session_id)
        return success('Annotations saved!')
    return error('Annotation saving failed!')

@app.route('/annotate/get_all')
def get_CSV():
    csv_data = database.downloadCSV('dummy_session')
    with BytesIO() as outf:
        w = csv.writer(outf)
        w.writerows(csv_data)
        outf.seek(0)
        return send_file(outf, as_attachment=True,
                            mimetype='text/csv',
                            download_name='annotations.csv')

# testing purposes - bryant
@app.route('/highlight')
def highlight():
    return render_template('highlightpdf.html')

# Helper functions

def error(message):
    return jsonify({'error': message}), 400
def success(message):
    return jsonify({'success': message}), 200
def round_decimals(coord, places):
    return (round(coord[0], places),
            round(coord[1], places),
            round(coord[2], places),
            round(coord[3], places),
            coord[4])
# Get context, bbox, page size
def context_bbox_ps(file_bytes):
    with fitz.open(stream=file_bytes, filetype="pdf") as doc:
        text = ""
        word_info = []
        ps = [0, 0]
        for i, page in enumerate(doc):
            text += page.get_text()
            ps[0] = max(ps[0], page.mediabox.x1)
            ps[1] = max(ps[1], page.mediabox.y1)
            word_info.extend([round_decimals(word[:5], places=2) for word in page.get_text("words")])

    print(f'New annots added -- page_size: {repr(ps)}')
    return text, word_info, ps

if __name__ == "__main__":
    app.run(host='0.0.0.0', port=8102) 

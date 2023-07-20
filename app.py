from flask import Flask, request, render_template, send_file, jsonify, redirect, url_for, session
from flask_login import LoginManager, login_user, login_required, current_user
from io import BytesIO
from base64 import b64encode
from hashlib import sha256
from werkzeug.utils import secure_filename
from datetime import datetime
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

@login_manager.unauthorized_handler
def unauthorized():
    return redirect(url_for('login'))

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
            self.model, self.tokenizer = model.load_model('roberta', BASE_ROBERTA)
        elif architecture == 'impira':
            self.model, self.tokenizer = model.load_model('impira', BASE_IMPIRA)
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
        login_user(user)
        new_session_id = sha256((user.username + str(datetime.today())).encode('utf-8')).hexdigest()
        app.logger.debug(f"Logging in {user.username} into session: {new_session_id}")
        # Save session_id to cookies
        session["session_id"] = new_session_id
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
    app.logger.info(f"User {current_user.username} at homepage")
    return render_template('home.html')

@app.route('/upload_page')
@login_required
def load_upload_page():
    return render_template('annotate/upload_page.html')

@app.route('/annotate_page')
@login_required
def load_annotate_page():
    return render_template('annotate/annotate_page.html')

@app.route('/upload', methods=['POST'])
@login_required
def upload():
    curr_session_id = session["session_id"]
    session_dict[curr_session_id] = Session(curr_session_id)
    app.logger.debug(f"User {current_user.username} starting annotation with session: {curr_session_id}")
    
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
@login_required
def annotate(index):
    if request.method == 'GET':
        if 0 <= index < session_dict[session["session_id"]].len_pdfs():
            pdf = session_dict[session["session_id"]].pdfs[index]
            hash = sha256(pdf.bytes + pdf.filename.encode('utf-8')).hexdigest()
            response = database.findPdfHash(hash)
            response['filename'] = pdf.filename
            response['pdf_bytes'] = b64encode(pdf.bytes).decode('utf-8')
            return jsonify(response), 200
        return error("PDF doesn't exist!")
    
    # POST
    curr_session_id = session["session_id"]

    # Nones are temporary
    saved = database.saveAnnotations(
        session_id=curr_session_id,
        con=session_dict[curr_session_id].pdfs[index].context,
        que=None,
        ans=None,
        bbx=session_dict[curr_session_id].pdfs[index].bbox,
        ps=session_dict[curr_session_id].pdfs[index].page_size,
        pdf_h=sha256(session_dict[curr_session_id].pdfs[index].bytes + session_dict[curr_session_id].pdfs[index].filename.encode('utf-8')).hexdigest()
    )
    if saved:
        database.update_docs_and_datetime(curr_session_id, current_user.username, datetime.today())
        return success('Annotations saved!')
    return error('Annotation saving failed!')

@app.route('/annotate/get_all')
@login_required
def get_CSV():
    csv_data = database.downloadCSV(session["session_id"])
    with BytesIO() as outf:
        w = csv.writer(outf)
        w.writerows(csv_data)
        outf.seek(0)
        return send_file(outf, as_attachment=True,
                            mimetype='text/csv',
                            download_name='annotations.csv')

@app.route('/train', methods=['GET', 'POST'])
@login_required
def train():
    if request.method == 'GET':

        #train_table = database.get_train_table()
        train_table = [['dummy_session1', 'fakeuser1', '1920 10:11:12', 4],
         ['dummy_session2', 'fakeuser2', '1921 10:11:12', 5],
         ['dummy_session3', 'fakeuser3', '1922 10:11:12', 6],
         ['dummy_session4', 'fakeuser4', '1923 10:11:12', 7],
         ['dummy_session5', 'fakeuser5', '1924 10:11:12', 8]
         ]
        
        #model_names = database.get_model_names()
        model_names = ['model1', 'model2', 'model3']
        # Using Jinja2 templating to fill in table
        return render_template('train.html', table=train_table, models=model_names)
    
    # Input: List of session_ids and architecture to do training
    data = request.get_json()
    session_ids = data.get('session_ids')
    model_id = data.get('model_id')
    architecture = data.get('architecture')
    curr_session_id = session["session_id"]

    # Can't fully test without code to create some fake annotations
    from time import sleep
    sleep(5)
    return success("Nice")

    try:
        session_dict[curr_session_id].add_model(architecture)
        dataset = database.train_dataset(session_ids, architecture)
        path_saved = model.train(architecture,
                                session_dict[curr_session_id].model,
                                session_dict[curr_session_id].tokenizer,
                                dataset)
        database.save_model(model_id, architecture, current_user.username, datetime.today(), path_saved)
        return success('Model training success!')
    except:
        return error('Model training error!')

@app.route('/predict', methods=['GET', 'POST'])
@login_required
def predict_model_choice():
    if request.method == 'GET':
        #predict_table = database.get_predict_table()
        predict_table = [['modelID1', 'roberta', 'user1', '1990 11:19:29'],
         ['modelID2', 'roberta', 'user10', '1920 10:89:29'],
         ['modelID69', 'impira', 'user2', '1920 10:09:29'],
         ['modelID3', 'roberta', 'user3', '1920 10:49:29'],
         ['modelID4', 'impira', 'user15', '1920 1123:19:29'],
         ['modelID5', 'roberta', 'user10', '1920 12:19:29'],
         ['modelID3', 'roberta', 'user3', '1920 10:49:29'],
         ['modelID4', 'impira', 'user15', '1920 1123:19:29'],
         ['modelID5', 'roberta', 'user10', '1920 12:19:29'],
         ['modelID3', 'roberta', 'user3', '1920 10:49:29'],
         ['modelID4', 'impira', 'user15', '1920 1123:19:29'],
         ['modelID5', 'roberta', 'user10', '1920 12:19:29']]

        return render_template('predict.html', models=predict_table)
    
    try:
        model_id = request.form.get('model_id')
        model_info = database.find_model(model_id)
        curr_session_id = session['session_id']
        session_dict[curr_session_id].model, session_dict[curr_session_id].tokenizer = model.load(model_info.architecture, model_info.save_path)
        # Redirect to predict/upload page
        return success('Predict model selection success.')
    except:
        return error('Predict model selection failed.')

@app.route('/predict/upload', methods=['GET', 'POST'])
@login_required
def predict_upload():
    # Page to let the user upload some prediction docs and input some questions
    pass

@app.route('/predict/<int:index>', methods=['GET', 'POST'])
@login_required
def predict_render(index):
    # Show each highlighted document to the user
    pass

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
    app.run(host='0.0.0.0', port=8102, debug=True) 

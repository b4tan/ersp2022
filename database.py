from sqlalchemy import create_engine, Column, String, Integer
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.dialects.mysql import LONGTEXT, TEXT, TINYTEXT, SMALLINT, INTEGER, DATETIME
from flask_login import UserMixin
from ast import literal_eval
from datasets import Dataset

Base = declarative_base()

class Users(UserMixin, Base):
    __tablename__ = 'login'
    username = Column(String(128), primary_key=True, nullable=False)
    password = Column(String(128), nullable=False)

    def get_id(self):
        return str(self.username)

class TrainSession(Base):
    __tablename__ = 'sessions'
    session_id = Column(String(64), primary_key=True, nullable=False)
    username = Column(String(128), nullable=False)
    datetime = Column(DATETIME, nullable=False)
    docs = Column(SMALLINT, nullable=False)

class Annotation(Base):
    __tablename__ = 'annotations'
    id = Column(INTEGER, primary_key=True, autoincrement=True, nullable=False)
    session_id = Column(String(64), nullable=False)
    context = Column(LONGTEXT, nullable=False)
    question = Column(TEXT, nullable=False)
    answer = Column(TEXT, nullable=False)
    bbox = Column(LONGTEXT, nullable=False)
    page_size = Column(TINYTEXT, nullable=False)
    pdf_hash = Column(String(64), nullable=False)

class Model(Base):
    __tablename__ = 'models'
    model_id = Column(String(128), primary_key=True, nullable=False)
    architecture = Column(TINYTEXT, nullable=False)
    username = Column(String(128), nullable=False)
    datetime = Column(DATETIME, nullable=False)
    save_path = Column(TEXT, nullable=False)

engine = create_engine('mysql+mysqlconnector://root:root@mysql-db:3306/ersp', echo=True)
Base.metadata.bind = engine

# NOT the same as the session_id.
# Needed for database manipulation.
Session = sessionmaker(bind=engine)
session = Session()

# Creates tables if they don't exist
Base.metadata.create_all(engine)

def findUser(user):
    item = session.query(Users).filter_by(username=user).first()
    return item

def createUser(username, password):
    try:
        user = Users(username=username, password=password)
        session.add(user)
        session.commit()
        return True
    except:
        return False
    

def saveAnnotations(session_id, con, que, ans, bbx, ps, pdf_h):
    # While there may be multiple annotations to a
    # single PDF, this function can only be used for
    # one PDF at a time
    
    # questions: ['question1', 'question2', ...]
    # answers: [{'text': ['answer1'], 'answer_start': [10]}, ...]

    # This should be removed, but just to get it working.
    que = ['This is dummy question 1.',
                 'This is dummy question 2.']
    ans = [{'text': [con[0:10]], 'answer_start': [0]},
               {'text': [con[10:20]], 'answer_start': [10]}]

    entries = [Annotation(
        session_id = session_id,
        context = con,
        question = q,
        answer = repr(a),
        bbox = repr(bbx),
        page_size = repr(ps),
        pdf_hash = pdf_h,
        ) for q, a in zip(que, ans)]
    
    try:
        session.add_all(entries)
        session.commit()
        return True
    except:
        return False


def downloadCSV(session_id):
    data = session.query(Annotation).filter_by(session_id=session_id).all()
    return [[item.context, item.question, item.answer, item.bbox, item.page_size] for item in data]

def findPdfHash(hash):
    annots = session.query(Annotation).filter_by(pdf_hash=hash).all()
    return {
        'question': [item.question for item in annots],
        'answer': [item.answer for item in annots]
    }

def train_dataset(session_ids, architecture):

    data = session.query(Annotation).filter(Annotation.session_id.in_(session_ids)).all()

    if architecture == 'roberta':
        dataset = [{
            'id': i,
            'title': 'no title',
            'question': item.question,
            'context': item.context,
            'answers': literal_eval(item.answer)
            } for i, item in enumerate(data)]
    elif architecture == 'impira':
        dataset = [{
            'id': i,
            'title': 'no title',
            'question': item.question,
            'context': item.context,
            'answers': literal_eval(item.answer),
            'bbox': literal_eval(item.bbox),
            'page_size': literal_eval(item.page_size),
            } for i, item in enumerate(data)]
    
    dataset = Dataset.from_list(dataset)
    return dataset

def save_model(model_id, architecture, username, datetime, save_path):
    try:
        model = Model(model_id=model_id,
                      architecture=architecture,
                      username=username,
                      datetime=datetime,
                      save_path=save_path)
        session.add(model)
        session.commit()
        return True
    except:
        return False

def get_model_names():
    models = session.query(Model).all()
    return [item.model_id for item in models]

def find_model(model_id):
    existing_model = session.query(Model).filter_by(model_id=model_id).first()
    return existing_model

def update_docs_and_datetime(session_id, username, datetime):
    item = session.query(TrainSession).filter_by(session_id=session_id).first()
    if item:
        item.datetime = datetime
        item.docs += 1
        session.merge(item)
    else:
        session.add(TrainSession(session_id=session_id,
                            username=username,
                            datetime=datetime,
                            docs=1))
    session.commit()

def get_train_table():
    rows = session.query(TrainSession).all()
    return [[item.session_id, item.username, item.datetime, item.docs] for item in rows]

def get_predict_table():
    models = session.query(Model).all()
    return [[item.model_id, item.architecture, item.username, item.datetime] for item in models]

    






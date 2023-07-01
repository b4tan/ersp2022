from sqlalchemy import create_engine, Column, String, Integer
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.dialects.mysql import LONGTEXT, TEXT, TINYTEXT, SMALLINT
from ast import literal_eval
from datasets import Dataset
import fitz

engine = create_engine('mysql+mysqlconnector://root:root@mysql-db:3306/ersp', echo=True)

# Remove in the future!
from sqlalchemy import MetaData, Table
meta = MetaData()

annots = Table(
    'annotations', meta,
    Column('session_id', String(64), primary_key=True),
    Column('context', LONGTEXT),
    Column('question', TEXT),
    Column('answer', TEXT),
    Column('bbox', LONGTEXT),
    Column('page_size', TINYTEXT),
)

ndocs = Table(
    'num_docs', meta,
    Column('session_id', String(64), primary_key=True),
    Column('docs', SMALLINT),
)

mods = Table(
    'models', meta,
    Column('session_id', String(64), primary_key=True),
    Column('model_id', String(64)),
    Column('architecture', TINYTEXT),
    Column('save_path', TEXT),
)

meta.create_all(engine)
# Remove in the future!

Base = declarative_base()
Base.metadata.create_all(engine)

# NOT the same as the session id.
# Needed for database manipulation.
Session = sessionmaker(bind=engine)
session = Session()

class Annotation(Base):
    __tablename__ = 'annotations'
    session_id = Column(String(64), primary_key=True)
    context = Column(LONGTEXT)
    question = Column(TEXT)
    answer = Column(TEXT)
    bbox = Column(LONGTEXT)
    page_size = Column(TINYTEXT)

class numDocs(Base):
    __tablename__ = 'num_docs'
    session_id = Column(String(64), primary_key=True)
    docs = Column(SMALLINT)

class Model(Base):
    __tablename__ = 'models'
    session_id = Column(String(64), primary_key=True)
    model_id = Column(String(64))
    architecture = Column(TINYTEXT)
    save_path = Column(TEXT)

def saveAnnotations(session_id, con, que, ans, bbx, ps):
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
        session_id=session_id,
        context = con,
        question = q,
        answer = repr(a),
        bbox = repr(bbx),
        page_size = repr(ps)
        ) for q, a in zip(que, ans)]
    
    session.add_all(entries)
    session.commit()

def incrementNumDocs(session_id):
    item = session.query(numDocs).filter_by(session_id=session_id).first()
    if item:
        item.docs += 1
        session.merge(item)
    else:
        session.add(numDocs(session_id=session_id, docs=1))
    session.commit()

def downloadCSV(session_id):
    data = session.query(Annotation).filter_by(session_id=session_id).all()
    return [[item.context, item.question, item.answer, item.bbox, item.page_size] for item in data]

def train(session_ids, architecture):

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
            'bbox': item.bbox,
            'page_size': item.page_size
            } for i, item in enumerate(data)]
    
    dataset = Dataset.from_list(dataset)

    # Train model TODO
        

import os
from celery import Celery
from database import train_dataset, save_model
from model import train, load_model
from datetime import datetime
from sqlalchemy.orm import sessionmaker, declarative_base, scoped_session
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError

celery = Celery('worker', broker='redis://redis:6379/0', backend='redis://redis:6379/0')
BASE_ROBERTA = "deepset/roberta-base-squad2"
BASE_IMPIRA = "impira/layoutlm-document-qa"

# engine = create_engine('mysql+mysqlconnector://root:root@mysql-db:3306/ersp', echo=True)
# Session = scoped_session(sessionmaker(bind=engine))
# session = Session()

# def save_model(model_id, architecture, username, datetime, save_path):
#     try:
#         print("SAVING MODEL", flush=True)
#         model = Model(model_id=model_id,
#                       architecture=architecture,
#                       username=username,
#                       datetime=datetime,
#                       save_path=save_path)
#         session.add(model)
#         session.commit()
#         return True
#     except IntegrityError as e:
#         print("IntegrityError during save_model:", e)
#         session.rollback()
#         return False
#     except Exception as e:
#         print("Error:", e)
#         return False


@celery.task
def background_train_and_save(architecture, session_ids, path_saved, model_id, username):
    print("starting worker job", flush=True)
    if architecture == "roberta":
        model, tokenizer = load_model("roberta", BASE_ROBERTA)
    elif architecture == "impira":
        model, tokenizer = load_model("impira", BASE_IMPIRA)
    else:
        raise Exception("Invalid architecture!")
    
    dataset = train_dataset(session_ids, architecture)
    train(
        architecture,
        model,
        tokenizer,
        dataset,
        path_saved,
    )

    saved = save_model(
        model_id, architecture, username, datetime.today(), path_saved
    )
    if not saved:
        #raise Exception(f"Error while saving trained model")
        print("shit")
    else:
        print(f"saved correctly {saved}")
    print("finished worker job", flush=True)

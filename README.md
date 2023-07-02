# ersp2022-emnlp
This version of app doesn't hook up database, but the Docker image will create a mySQL database for you. To test your database code, uncomment the lines mentioning `database` in `app.py`.

Take a look in `database.py` for examples of how to interact with the database or just ask Alex.

## Docker
Docker lets you install all of the requirements and setup a database without installing a bunch of stuff on your local system.

To use it, clone the git repo.

```git clone git@github.com:alextongdo/ersp2022-emnlp.git```

Install Docker.
https://docs.docker.com/get-docker/

Navigate to wherever you saved the repo and use the following command.

```docker compose up```

The installation should have installed
[Docker Desktop](https://docs.docker.com/desktop/)
to your computer, which I found to be the easiest way to start and stop the app. 

In Docker Desktop, you should see a runnning Docker container called `ersp`. Within it, there should be `app` and `mysql-db` containers. If you make changes to the source code, just restart the `app` container by pressing the three vertical dots and Restart button.

Notice that you can independently restart the app and database, or both. You don't have to restart the database to restart the app. 

**IMPORTANT!**
Restarting the database without deleting and recreating the container will keep all your data. If you need to start with a clean database, delete your containers and start over!

The app defaults to port 8102.

If you have any questions contact Alex.
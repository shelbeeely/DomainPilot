FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && mkdir data && chown 10001:10001 data
COPY pilot pilot
COPY web web
COPY migrations migrations
COPY example.json .
USER 10001:10001
CMD ["uvicorn","pilot.app:factory","--factory","--host","0.0.0.0","--port","8000"]

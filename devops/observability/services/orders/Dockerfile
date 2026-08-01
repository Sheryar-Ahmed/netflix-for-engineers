FROM python:3.12-slim
WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# OpenTelemetry is set up inside main.py, so we run uvicorn directly.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8081"]

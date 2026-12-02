#!/bin/bash
set -e
echo "Inicializando bucket S3 learnhub-media no LocalStack..."
awslocal s3 mb s3://learnhub-media 2>/dev/null || true
awslocal s3 ls

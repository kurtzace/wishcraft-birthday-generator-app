terraform {
  required_version = ">= 1.4.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

variable "aws_region" {
  type    = string
  default = "ap-south-1"
}
variable "bucket_name" {
  type        = string
  description = "Globally unique S3 bucket name for public model objects only."
  default     = "kurtzace-public-llms"
}
variable "app_origin" {
  type        = string
  default     = "https://kurtzace.github.io"
  description = "Exact HTTPS origin of the deployed application."
  validation {
    condition     = startswith(var.app_origin, "https://")
    error_message = "app_origin must use HTTPS."
  }
}
variable "github_repository" {
  type        = string
  description = "GitHub owner/repository allowed to assume the publisher role."
  default     = "kurtzace/wishcraft-birthday-generator-app"
}
variable "github_oidc_provider_arn" {
  type        = string
  description = "Existing IAM OIDC provider ARN for token.actions.githubusercontent.com."
}

resource "aws_s3_bucket" "models" {
  bucket = var.bucket_name
  tags   = { Purpose = "public-webllm-model-artifacts" }
}

resource "aws_s3_bucket_ownership_controls" "models" {
  bucket = aws_s3_bucket.models.id
  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_public_access_block" "models" {
  bucket                  = aws_s3_bucket.models.id
  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = false
  restrict_public_buckets = false
}

resource "aws_s3_bucket_versioning" "models" {
  bucket = aws_s3_bucket.models.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "models" {
  bucket = aws_s3_bucket.models.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_cors_configuration" "models" {
  bucket = aws_s3_bucket.models.id
  cors_rule {
    allowed_methods = ["GET", "HEAD"]
    allowed_origins = [var.app_origin]
    allowed_headers = ["*"]
    max_age_seconds = 86400
  }
}

data "aws_iam_policy_document" "public_read" {
  statement {
    sid    = "PublicReadOnlyModelArtifacts"
    effect = "Allow"
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.models.arn}/models/*"]
  }
}

resource "aws_s3_bucket_policy" "models" {
  bucket = aws_s3_bucket.models.id
  policy = data.aws_iam_policy_document.public_read.json
}

data "aws_iam_policy_document" "github_assume" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [var.github_oidc_provider_arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.github_repository}:ref:refs/heads/main"]
    }
  }
}

resource "aws_iam_role" "model_publisher" {
  name               = "${replace(var.bucket_name, "-", "_")}_model_publisher"
  assume_role_policy = data.aws_iam_policy_document.github_assume.json
}

data "aws_iam_policy_document" "publisher" {
  statement {
    actions   = ["s3:PutObject", "s3:GetObject"]
    resources = ["${aws_s3_bucket.models.arn}/models/*"]
  }
  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.models.arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["models/*"]
    }
  }
}

resource "aws_iam_role_policy" "publisher" {
  role   = aws_iam_role.model_publisher.id
  policy = data.aws_iam_policy_document.publisher.json
}

output "model_bucket_name" { value = aws_s3_bucket.models.id }
output "model_publisher_role_arn" { value = aws_iam_role.model_publisher.arn }

terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

provider "aws" {
  region = "us-east-1"
}

variable "ssh_cidr" {
  description = "Your public IPv4 address followed by /32"
  type        = string

  validation {
    condition     = can(cidrnetmask(var.ssh_cidr)) && endswith(var.ssh_cidr, "/32")
    error_message = "Use one IPv4 address followed by /32."
  }
}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }

  filter {
    name   = "default-for-az"
    values = ["true"]
  }
}

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }
}

resource "aws_security_group" "tracker" {
  name_prefix = "food-waste-tracker-"
  description = "Allow SSH from my IP and public web traffic"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "SSH from my computer"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.ssh_cidr]
  }

  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_instance" "tracker" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = "t3.micro"
  subnet_id              = sort(tolist(data.aws_subnets.default.ids))[0]
  vpc_security_group_ids = [aws_security_group.tracker.id]
  key_name               = "vockey"

  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    encrypted   = true
    volume_type = "gp3"
    volume_size = 20
  }

  tags = {
    Name = "food-waste-tracker"
  }
}

resource "aws_eip" "tracker" {
  domain = "vpc"

  tags = {
    Name = "food-waste-tracker"
  }
}

resource "aws_eip_association" "tracker" {
  instance_id   = aws_instance.tracker.id
  allocation_id = aws_eip.tracker.id
}

output "public_ip" {
  description = "Fixed public address for the tracker server"
  value       = aws_eip.tracker.public_ip
}

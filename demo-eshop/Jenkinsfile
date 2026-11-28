pipeline {
  agent { docker { image 'golang:1.26' } }
  stages {
    stage('Test') { steps { sh 'cd backend && go test ./...' } }
    stage('Image') { steps { sh 'docker build -t eshop .' } }
  }
}

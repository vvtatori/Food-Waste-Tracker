# Frontend deployment for Food Waste Tracker

This automates **frontend updates** on the existing EC2 instance. It does
not recreate AWS infrastructure, deploy backend code, or migrate PostgreSQL.
It needs no AWS or SSH credentials in GitHub and does not open port 22.
The release archive contains only public frontend files.

## Before the first deploy

1. Extract the ZIP into the root of your styling branch. It adds
   .github/workflows/deploy.yml and two files under infra/deploy/.
2. In GitHub, go to **Settings → Secrets and variables → Actions → Variables**.
   Add a repository variable named **APP_URL**. Its value is your existing
   HTTPS app URL, e.g. https://YOUR_ELASTIC_IP, without /api/health at the end.
3. Start Learner Lab and confirm the current app opens.
4. Copy the two scripts to EC2 using PowerShell from the branch folder:

       $serverIp = Read-Host "Enter your Elastic IP"
       scp -i "$HOME\Downloads\labsuser.pem" -r infra/deploy ("ubuntu@{0}:/home/ubuntu/frontend-deploy" -f $serverIp)
       ssh -i "$HOME\Downloads\labsuser.pem" "ubuntu@$serverIp"

   If you used a different PEM filename, use that filename here.
   On the first upload, /home/ubuntu/frontend-deploy should not already exist.
5. In Ubuntu, run:

       cd ~/frontend-deploy
       sed -i 's/\r$//' install-frontend-deploy.sh pull-frontend.sh
       bash install-frontend-deploy.sh

   The first check can say "No frontend release yet." This is expected.
   The install only adds a timer/updater; it does not change Nginx routing,
   the certificate files, FastAPI or PostgreSQL.

## Deploy the new design

Commit these files and the frontend changes on your feature branch. Open a
pull request, wait for the checks, and merge into main. The new deployment
workflow runs after CI checks pass for the push to main. It won't run for
a pull request or a feature-branch build. If the first automatic run doesn't
start, use **Actions → Deploy frontend to EC2 → Run workflow → main** after CI
is green.

GitHub publishes a versioned frontend release. The EC2 timer checks for it
about every 90 seconds, checks the GitHub asset digest, and puts the static
files in the already configured Nginx folder. The workflow verifies the
commit served by the site and calls /api/health before it reports success.

Keep Learner Lab running for the first successful workflow. If it is stopped,
GitHub can publish the release but the app cannot pick it up until EC2 comes
back online, and the live verification step will fail. Rerun after starting
the lab. Useful server commands:

    sudo journalctl -u food-waste-frontend.service -n 25 --no-pager
    sudo systemctl start food-waste-frontend.service

Capture the successful GitHub Actions run and the live site for the report.
Don't call the workflow proven until the live verification step passes.

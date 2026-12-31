# AEGIS V2 release checklist

## Before the first commit

- [ ] Back up any custom README before copying the new one.
- [ ] Keep the Vite source, package manifest, lockfile and build configuration together.
- [ ] Include the actual Wokwi project files if you want reviewers to reproduce the ESP32 setup. Copy the working sketch.ino, diagram.json and libraries.txt to firmware/ after reviewing them for secrets.
- [ ] Check that the staged files exclude node_modules/, dist/, .env files, credentials, editor state and local report downloads.
- [ ] Confirm that all three WebP images in docs/ are staged.
- [ ] Run the production preview and test the five routes.
- [ ] Run all eleven tests. Export the diagnostic snapshot locally before reloading.

## After publishing

- [ ] Check image links and the architecture diagram on GitHub.
- [ ] Test the public site in a fresh browser session with Wokwi stopped. Demo should work independently.
- [ ] Trigger overheating, clear the fault, then reset. Check the log and exports.
- [ ] For a temporary live test, use synthetic data and verify that both potentiometers match the displayed telemetry.
- [ ] Stop Wokwi and check for a stale-data warning after the live timeout. Resume the simulation and check recovery.
- [ ] Add the verified public URL to the GitHub About section.

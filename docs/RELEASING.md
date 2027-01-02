# Publishing a new version

How a change gets from this repo to the treadmill.

## Each time

1. Merge the features you want into `develop`. That alone publishes nothing.
2. Open a small pull request that changes two files:
   - `console/stride/app/build.gradle.kts`: add 1 to `versionCode`, and choose a new `versionName`.
   - `console/stride/update-notes.json`: the same `versionCode`, and what's new. Up to eight notes, each with a title and a sentence. Add `"moves": true` to any that changes how the belt or the deck moves, and the treadmill will say so.
3. Merge it. The [update workflow](../.github/workflows/update.yml) runs the unit tests and then waits.
4. GitHub emails you to review the deployment. Open it, press **Review deployments**, tick **release** and press **Approve and deploy**. Only the owner does this.
5. A few minutes later it's on the [releases page](https://github.com/AEngineer85/strideApp/releases). Treadmills find it within a day, or straight away with **Settings > About > CHECK**.

To not publish it, press **Reject**. Running the workflow again asks again.

## The signing key

Android installs an update only if it's signed with the same key as the version already there. Ours is made once and used forever.

| | |
|---|---|
| The key and its password | Kept by the owner, with a backup. Never in this repo, and never pasted into a chat. |
| GitHub's copy | In the `release` environment, which needs the owner's approval before a workflow can read it. |

To set up that environment, go to **Settings > Environments** and make one called `release`. Turn on **Required reviewers** and add the owner. Limit **Deployment branches** to `develop`. Then add two environment secrets:

- `STRIDE_KEYSTORE_BASE64`: the keystore file, as base64.
- `STRIDE_KEYSTORE_PASSWORD`: its password.

The key's alias is `stride`. Both must be environment secrets, not repository secrets, or the approval protects nothing.

**If the key is lost**, no treadmill can be updated over wifi again. You'd make a new key, uninstall STRIDE and install the new build from a computer, which deletes people, settings and workouts.

**If someone else gets it**, they still need to publish to this repo's releases to reach a treadmill. Change the GitHub password, delete any release you didn't make, and replace the key as above.

## If a version is bad

Publish a fixed one with a higher `versionCode`. Android won't go back to a lower one. Deleting the bad release stops treadmills that haven't updated yet from finding it.

## Checks before anything is published

The workflow stops if the `release` environment doesn't need a reviewer, the tests fail, the notes are for another version, or the built file isn't the treadmill's STRIDE with the right version number. It's built on a clean machine, so nobody's broker details can be in it.

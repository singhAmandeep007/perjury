# The webhook is only a hint

A pull request trial starts from a "/perjury" comment delivered by a GitHub webhook to a public URL.
The court trusts nothing in that delivery: it re-reads the comment through the GitHub connector and starts only if GitHub says the repository owner wrote it, in an allowed repository, and it was not handled before.
This avoids storing a webhook secret on the court.
Pull requests from forks are refused, because their code would run on the Sprite that holds the model login.

## Considered Options

- **A signed webhook secret.** Proves the sender, but adds a secret to create, store and rotate, and still would not say who commented.
- **Polling for comments.** No public endpoint, but the court would have to stay awake all the time.
- **A run button on the page.** Needs its own authentication.

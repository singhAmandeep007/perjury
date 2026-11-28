# Court and defendant on separate Sprites

The court and the code on trial each get their own Sprite, so a pull request cannot touch the evidence, the verdict or any credential.
The court alone may use the GitHub connector, and holds a Sprites token restricted to the defendant's name.
The defendant needs no GitHub access, no token and no model login, so give it none.
The court takes a checkpoint before each trial and restores it afterwards, so nothing a pull request did stays behind.

## Considered Options

- **A Custom API connector pointing at the Sprites API**, so the court holds no token. Fly rejects it: "base URL targets the Sprites API itself".
- **One Sprite for both.** Pull request code could read the connector and rewrite the evidence.

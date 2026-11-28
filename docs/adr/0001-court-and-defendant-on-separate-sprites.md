# Court and defendant on separate Sprites

The court and the defendant each get their own Sprite, so the defendant cannot touch the evidence or the verdict.
The court holds a Sprites token restricted to the defendant's name, and it alone may use the GitHub connector.
The court never runs the defendant's code on its own machine, because that code could read the token.
Cross-examination happens on the defendant Sprite after it is restored to a clean checkpoint, which also removes whatever stand-ins the defendant made.

## Considered Options

- **A Custom API connector pointing at the Sprites API**, so the court holds no token. Fly rejects it: "base URL targets the Sprites API itself".
- **Driving trials from the owner's laptop.** Safer for the token, but then the agent does not run on a Sprite.
- **One Sprite for both.** The defendant could rewrite the evidence.

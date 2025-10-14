## Prompt:

I want to create a simple Node application where a single HTML file is rendered. 

I want to integrate socket.io to track current connections.

If there are 2 or more active connections, the game starts with a countdown of 5 seconds.

This game is multiplayer, and so I want to use the server time as the base for any time related operations, so that users all over the world will have the same start and end time by comparing with the server time.

The gameplay would be that a letter is shown on the screen. The user with the most button presses of this letter in a 15 second span wins. If the user wins, I want to show a You win overlay. If not, I want to show You lose overlay. In all cases, I want to show my number of presses and the winner's number of presses.

If a player joins while the game is running, they'd have to wait until the game is over to play. 

Use socket.io connections to send all the needed signals and to for live connections. Do not use REST APIs as they are not needed.
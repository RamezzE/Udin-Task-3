# Udin Task 3

## Letter Tapper

## Video Preview

https://github.com/user-attachments/assets/40611175-aae4-4d42-b40b-3ed52812b045

## Methodology 

This is the general outline of the project's structure: 

<img width="1096" height="400" alt="Udin Task 3" src="https://github.com/user-attachments/assets/0a63fe7c-452e-4286-bcfc-b1fcbce8de03" />

Using Socket.io to keep track of live connections, the game is started whenever 2 or more users are connected. 
The server sends the server time to the clients to keep the start time consistent and fair for people connecting from different timezones. This is achieved by using the server time to check when the game starts or ends, not depending on the device local time for any user.

This was tested by changing the timezone of my mobile phone and connecting as shown in the video.

## How AI helped
I used ChatGPT 5 to assist in development. 

It helped in
- Creating a quick interface
- Setting up socket.io & adjusting the events emitted by it as well as handling them.


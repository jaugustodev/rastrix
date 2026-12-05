export class InvalidChatMessageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidChatMessageError";
  }
}

export class ChatModelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatModelError";
  }
}
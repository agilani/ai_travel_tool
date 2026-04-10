import { ChatMessage } from '../interface/chatMessage';

export class TravelChatDto {
  message: string;
  history?: ChatMessage[];
  constructor(message: string, history?: ChatMessage[]) {
    this.message = message;
    this.history = history ? history : [];
  }
}

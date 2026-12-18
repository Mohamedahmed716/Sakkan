export interface RoommateMessageResponse {
  id: number;
  conversationId: number;
  senderId: number;
  body: string;
  sentAt: string;
}

export interface RoommateConversationResponse {
  id: number;
  otherParticipantId: number;
  lastMessage: RoommateMessageResponse;
  unreadCount: number;
  lastMessageAt: string | null;
}

export interface SendRoommateMessageRequest {
  recipientId: number;
  body: string;
}

export interface RoommatePageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

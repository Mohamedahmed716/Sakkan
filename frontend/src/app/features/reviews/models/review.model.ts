export interface CreateViewingReviewPayload {
  viewingId: number;
  rating: number;
  comment?: string;
}

export interface Review {
  id: number;
  reviewerId: number;
  agentId: number;
  viewingId: number | null;
  contractId: number | null;
  rating: number;
  comment: string | null;
  createdAt: string;
}

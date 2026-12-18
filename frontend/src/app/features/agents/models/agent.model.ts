import { PageResponse } from '../../properties/models/property.model';

export type { PageResponse };

export type AgentDirectorySort = 'rating,desc' | 'rating,asc' | 'reviews,desc';

export interface AgentDirectoryItem {
  id: number;
  username: string;
  phone: string | null;
  averageRating: number;
  reviewCount: number;
}

export interface AgentReviewItem {
  id: number;
  reviewerId: number;
  reviewerName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface AgentProfile {
  id: number;
  username: string;
  phone: string | null;
  averageRating: number;
  reviewCount: number;
  reviews: PageResponse<AgentReviewItem>;
}

export interface AgentDirectoryQuery {
  minRating?: number | null;
  sort?: AgentDirectorySort;
  page?: number;
  size?: number;
}

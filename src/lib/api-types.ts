// DTOs shared between API routes and client components.

import type { AnalyzedTrack, OrganizeMode, PlaylistAnalysis } from "@/lib/analysis/types";

export interface PlaylistSummaryDto {
  id: string; // Spotify playlist ID
  name: string;
  ownerName: string;
  imageUrl: string | null;
  trackTotal: number;
  isPublic: boolean | null;
  collaborative: boolean;
  spotifyUrl: string | null;
}

export interface PlaylistsResponse {
  playlists: PlaylistSummaryDto[];
}

export interface AnalysisResponse {
  playlist: PlaylistSummaryDto;
  analysis: PlaylistAnalysis;
  tracks: AnalyzedTrack[];
  analyzedAt: string; // ISO timestamp
}

export interface OrganizeRequestBody {
  mode: OrganizeMode;
  name?: string;
}

export interface OrganizeResponse {
  spotifyId: string;
  spotifyUrl: string | null;
  name: string;
  trackCount: number;
  removedCount: number;
}

export interface ApiErrorBody {
  error: string;
  code?: "unauthorized" | "reauth" | "forbidden" | "not_found" | "bad_request" | "spotify_error";
}

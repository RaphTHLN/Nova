interface TrackData {
  playing: boolean;
  title?: string;
  artist?: string;
  album_image?: string;
  artist_image?: string | null;
  progress_ms?: number;
  duration_ms?: number;
  error?: string;
}

interface TrackState extends TrackData {
  lastUpdated?: number;
}

export type { TrackData, TrackState };

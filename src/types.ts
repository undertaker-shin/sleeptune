export interface LyricLine {
  time: number;
  text: string;
  translation?: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  url: string;
  coverUrl: string;
  lyrics?: LyricLine[];
}

export interface PlaylistData {
  id: string;
  name: string;
  tracks: Track[];
}

export type TimerOption = 0 | 5 | 15 | 30 | 45 | 60 | number;


export type Profile = {
  userId: string;
  displayName: string;
  figureId: string;
  fairplay: number;
  skill: number;
  votes: number;
};

export type Venue = {
  id: string;
  name: string;
  sports: string;
  lat: number;
  lng: number;
  radiusM: number;
  city: string;
};

export type Npc = {
  id: string;
  venueId: string;
  name: string;
  figureId: string;
  fairplay: number;
  skill: number;
  votes: number;
  live: boolean;
  sport: string;
};

export type Team = {
  id: number;
  name: string;
  ownerId: string;
  rating: number;
  logo: string;
  recruiting: boolean;
  members: { name: string; personKey: string; role: "captain" | "member" }[];
  plays: { place: string; count: number }[];
  results: { sport: string; wins: number; losses: number }[];
  mine: boolean;
};

export type BoardRow = { playerKey: string; playerName: string; format: string; rating: number };

export type MatchRow = {
  id: number;
  sport: string;
  format: string;
  mode: string;
  opponentLabel: string;
  opponentKey: string | null;
  score: string;
  winner: string;
  aborted: boolean;
  vsComputer: boolean;
  status: string;
  host: boolean;
  rated: boolean;
};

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

export type Post = {
  id: number;
  authorName: string;
  body: string;
  code: string | null;
  kind: string;
  createdAt: string;
  source: string;
  sourceUrl: string | null;
  imageUrl: string | null;
  likes: number;
  liked: boolean;
};

export type Comment = {
  id: number;
  postId: number;
  authorName: string;
  body: string;
};

export type Person = { id: string; name: string };

export type TeamMember = {
  name: string;
  personKey: string;
  role: "captain" | "member";
};

export type TeamResult = { sport: string; wins: number; losses: number };

export type Team = {
  id: number;
  name: string;
  ownerId: string;
  rating: number;
  logo: string;
  recruiting: boolean;
  members: TeamMember[];
  plays: { place: string; count: number }[];
  results: TeamResult[];
  mine: boolean;
};

export type BoardRow = { playerKey: string; playerName: string; format: string; rating: number };

export type ScopeRow = {
  playerKey: string;
  playerName: string;
  format: string;
  scope: "city" | "court";
  scopeId: string;
  rating: number;
};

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
  refereeKey: string | null;
  refereeName: string;
  hostReady: boolean;
  guestReady: boolean;
  refReady: boolean;
  refOk: string;
  streaming: boolean;
  startedAt: string | null;
  rated: boolean;
  createdAt: string;
};

export type MailMessage = {
  id: number;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  body: string;
  createdAt: string;
};

export type LivePerson = { name: string; sport: string };

export type Vote = {
  id: number;
  targetKey: string;
  fromName: string;
  fairplay: number;
  skill: number;
  comment: string;
  sport: string;
  format: string;
  opponent: string;
  score: string;
};

export type Bootstrap = {
  profile: Profile;
  venues: Venue[];
  npcs: Npc[];
  checkinVenueId: string | null;
  posts: Post[];
  comments: Comment[];
  following: Person[];
  followers: Person[];
  closeFriends: Person[];
  teams: Team[];
  board: BoardRow[];
  scopes: ScopeRow[];
  matches: MatchRow[];
  live: LivePerson[];
  filming: boolean;
  unread: number;
  votes: Vote[];
  received: Vote[];
};

export type MatchInput = {
  sport: string;
  format: string;
  mode: "ranked" | "casual";
  place: string;
  opponentLabel: string;
  opponentKey: string | null;
  partnerLabel: string | null;
  score: string;
  winner: "me" | "opponent" | "";
  aborted: boolean;
  vsComputer: boolean;
  confirmed: boolean;
};

export type UserRole = 'user' | 'admin';

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface UserRecord extends SafeUser {
  passwordHash: string;
  createdAt: string;
}

export interface EventRecord {
  id: number;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRecord {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface BookingWithEvent extends BookingRecord {
  event: {
    id: number;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPrice: number;
  };
}

export interface AppConfig {
  jwtSecret: string;
  adminInviteCode?: string;
  corsOrigin?: string;
}

export interface AuthTokenPayload {
  sub: number;
  email: string;
  role: UserRole;
  name: string;
}

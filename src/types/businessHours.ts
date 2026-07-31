export interface Shift {
  startTime: string;
  endTime: string;
}

export interface BusinessHours {
  id: number;
  establishmentId: number;
  dayOfWeek: number;
  active: boolean;
}

export interface BusinessDay {
  dayOfWeek: number;
  active: boolean;
  shifts: Shift[];
}

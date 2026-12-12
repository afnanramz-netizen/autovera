import { create } from "zustand";

/*
  What the administrator's sidebar shows beside "Enquiries" and "Bookings":
  how many are waiting for a first look. The server counts them (the layout
  asks the database) and hands the numbers over; they are not kept between
  visits.
*/
type AdminWaiting = {
  enquiries: number | null;
  bookings: number | null;
  set: (counts: { enquiries: number | null; bookings: number | null }) => void;
};

export const useAdminWaiting = create<AdminWaiting>()((set) => ({
  enquiries: null,
  bookings: null,
  set: (counts) => set(counts),
}));

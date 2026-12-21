/** Real screens for the case studies of the live products. The people in them are demo accounts. */
import type { Shot } from '@/components/case/Shots.astro';
import officeoursTime from '@/assets/screens/officeours-time.webp';
import officeoursSlots from '@/assets/screens/officeours-slots.webp';
import officeoursLine from '@/assets/screens/officeours-line.webp';
import openbookHome from '@/assets/screens/openbook-home.webp';
import openbookBooking from '@/assets/screens/openbook-booking.webp';
import openbookSlip from '@/assets/screens/openbook-slip.webp';
import naelHome from '@/assets/screens/nael-home.webp';
import nael360 from '@/assets/screens/nael-360.webp';
import naelDecks from '@/assets/screens/nael-decks.webp';

export const SCREENS: Record<string, readonly Shot[] | undefined> = {
  officeours: [
    {
      src: officeoursTime,
      alt: 'Picking a start time and a length. The times that somebody else has are crossed out.',
      caption: 'Pick a time. Whatever is already booked is crossed out.',
    },
    {
      src: officeoursSlots,
      alt: 'Six office hour slots as tickets. Two are dashed because they clash with a class.',
      caption: 'Slots for your own modules only. Dashed ones clash with a class.',
    },
    {
      src: officeoursLine,
      alt: 'A page that says one student is ahead of you, with an estimated wait of 15 minutes.',
      caption: 'Your place in line on the day, without anyone’s name.',
    },
  ],
  openbook: [
    {
      src: openbookHome,
      alt: 'The home page: a search box over a shelf of books, each spine a person you can book.',
      caption: 'Every spine on the shelf is a person you can book.',
    },
    {
      src: openbookBooking,
      alt: 'The last booking step, with a paper slip, the price and what happens to the money.',
      caption: 'Three steps to book. Nothing is charged until the provider accepts.',
    },
    {
      src: openbookSlip,
      alt: 'A paid session as a borrowing slip with date stamps for every step so far.',
      caption: 'A paid session as a borrowing slip. Each step gets a stamp.',
    },
  ],
  'nael-studio': [
    {
      src: naelHome,
      alt: 'The home page: Designing spaces that speak, next to a white villa on dark blue.',
      caption: 'The home page.',
    },
    {
      src: nael360,
      alt: 'A bathroom with wooden walls inside a panorama viewer you can drag.',
      caption: 'A finished room you can look around in.',
    },
    {
      src: naelDecks,
      alt: 'Two fanned decks of photos, interiors on the left and exteriors on the right.',
      caption: 'Two decks of rooms and houses, to swipe or to click through.',
    },
  ],
};

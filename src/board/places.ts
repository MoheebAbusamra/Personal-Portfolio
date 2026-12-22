/**
 * What stands on the board, and where. Every place is a small piece that opens
 * into a machine, except the two that open a card (chess and contact).
 *
 * `say` tells visitors what to do. `real` says how the demo relates to the
 * project, and that made up data is made up. Keep both honest when editing.
 * The middle stays free, because the signature appears there. Names go beside the
 * outer columns, so pieces there never crowd each other.
 */
import type { Machine } from './machines/kit';
import { balance } from './machines/balance';
import { boost } from './machines/boost';
import { crowd } from './machines/crowd';
import { deadline } from './machines/deadline';
import { fleet } from './machines/fleet';
import { queue } from './machines/queue';
import { rondo } from './machines/rondo';
import { room } from './machines/room';
import { years } from './machines/years';

export type PlaceId =
  | 'factory-fleet'
  | 'ppo-mujoco'
  | 'delivery-time'
  | 'census-income'
  | 'officeours'
  | 'openbook'
  | 'nael-studio'
  | 'experience'
  | 'football'
  | 'chess'
  | 'contact';

export interface Place {
  id: PlaceId;
  name: string;
  /** Its square. Chess is the knight, which goes to its square when the tour is over. */
  square: string;
  machine?: { make: () => Machine; say: string; real: string };
  /** The full story, for projects. */
  href?: string;
}

export const PLACES: readonly Place[] = [
  {
    id: 'factory-fleet',
    name: 'Factory Delivery Fleet',
    square: 'a8',
    href: '/work/factory-fleet',
    machine: {
      make: fleet,
      say: 'Draw walls. Both robots search for a new way around, and the blue one waits for the other.',
      real: 'The project does this with A* in ROS 2 and Gazebo, then again with learned policies.',
    },
  },
  {
    id: 'ppo-mujoco',
    name: 'PPO on MuJoCo',
    square: 'd8',
    href: '/work/ppo-mujoco',
    machine: {
      make: balance,
      say: 'Forty beginners try to balance a pole. The best six teach the next forty. Click to push them.',
      real: 'A small learner in your browser, simpler than PPO. The project is 96 PPO runs on four simulated robots.',
    },
  },
  {
    id: 'delivery-time',
    name: 'Delivery Time Prediction',
    square: 'h8',
    href: '/work/delivery-time',
    machine: {
      make: boost,
      say: 'Draw any line. Small trees stack up until they follow it. A straight line can’t.',
      real: 'Your drawing, not delivery data. In the project the trees missed by 3.86 minutes and the straight line by 5.97.',
    },
  },
  {
    id: 'census-income',
    name: 'Census Income Classifier',
    square: 'a6',
    href: '/work/census-income',
    machine: {
      make: crowd,
      say: 'Click to add people, or drag a centre away. Six centres find the groups again.',
      real: 'Made up dots. The project sorted census records into six segments the same way, with KMeans.',
    },
  },
  {
    id: 'officeours',
    name: 'OfficeOurs',
    square: 'h5',
    href: '/work/officeours',
    machine: {
      make: queue,
      say: 'Check students in, in any order. The line sorts itself by booked time.',
      real: 'Made up students. The live queue in OfficeOurs follows the same rule.',
    },
  },
  {
    id: 'openbook',
    name: 'OpenBook',
    square: 'a2',
    href: '/work/openbook',
    machine: {
      make: deadline,
      say: 'Let a deadline pass and nothing happens. Open the page and the booking catches up.',
      real: 'Demo deadlines. OpenBook has no timers. It checks its rules whenever a booking is read.',
    },
  },
  {
    id: 'nael-studio',
    name: 'Nael Yafi Studio',
    square: 'b1',
    href: '/work/nael-studio',
    machine: {
      make: room,
      say: 'Drag to look around the room.',
      real: 'A sketch, not a real project of the studio. The live site does this with a 360 degree view of a finished room.',
    },
  },
  {
    id: 'experience',
    name: 'Experience',
    square: 'a4',
    machine: {
      make: years,
      say: 'Drag across the years and watch the tools pile up.',
      real: 'A degree, client work and an internship.',
    },
  },
  {
    id: 'football',
    name: 'The 6',
    square: 'h2',
    machine: {
      make: rondo,
      say: 'You are the holding midfielder. Pass before they close you down.',
      real: 'My position in football. Solid lines are passes that would get through right now.',
    },
  },
  { id: 'chess', name: 'Chess', square: 'e1' },
  { id: 'contact', name: 'Contact', square: 'g1' },
];

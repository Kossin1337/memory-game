import { Statistics } from "../../../../game/statistics";

export interface IPanel {
  statistics: Statistics;
  /* the calendar day of the device, null until the page runs in a browser */
  today: string | null;
  /* nothing has been played yet */
  empty: boolean;
}

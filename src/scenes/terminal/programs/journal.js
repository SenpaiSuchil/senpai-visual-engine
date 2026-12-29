/** Follows the journal until interrupted. Lines arrive at the scene's log rate. */
export class Journal {
  debt = 0;

  step(dt, term, params) {
    this.debt += params.rate * dt;
    while (this.debt >= 1) {
      this.debt--;
      term.writeLog();
    }
  }
}

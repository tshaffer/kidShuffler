import { Button, Paper, Stack, Typography } from '@mui/material';
import { PrintPages } from './ChartView.js';

/** The user guide. `pnpm guide` retakes its screenshots and makes the PDF from this same page. */
export function HelpPage() {
  return (
    <Stack spacing={2} sx={{ maxWidth: 860, mx: 'auto' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h5" component="h2" sx={{ flex: 1 }}>Help</Typography>
        <Button component="a" href="/KidShuffler-Guide.pdf" target="_blank" rel="noreferrer">Open as PDF</Button>
        <Button variant="outlined" onClick={() => window.print()}>Print this guide</Button>
      </Stack>
      <Paper variant="outlined" sx={{ px: { xs: 2, md: 5 }, py: 3 }}><Guide /></Paper>
      <PrintPages><Guide /></PrintPages>
    </Stack>
  );
}

function Shot({ name, alt }: { name: string; alt: string }) {
  return <img src={`/help/${name}.png`} alt={alt} />;
}

function Guide() {
  return (
    <article className="guide">
      <h1>KidShuffler guide</h1>
      <p>
        KidShuffler makes seating charts for your classes. It shuffles students while following your rules, lets you make
        changes by hand, and prints one page per class.
      </p>
      <p className="tip">
        <b>This is a trial version.</b> Please use made-up names until the school has approved storing real names and
        IEP or 504 information.
      </p>

      <h2>Quick start</h2>
      <ol>
        <li>Check the <b>Room layout</b>, including which seats can see the TVs and the interpreter.</li>
        <li>Open a class and choose <b>Students</b>, then <b>Paste a list</b>.</li>
        <li>Add details such as IEP, 504 and MLL, and any <b>Rules</b> about who to keep apart.</li>
        <li>Go to <b>Chart</b> and choose <b>Shuffle seats</b>. Make any changes you like.</li>
        <li>Choose <b>Mark in use</b>, then <b>Print</b>.</li>
      </ol>

      <h2>1. Set up the room</h2>
      <p>Choose <b>Room layout</b> at the top right. All of your classes use the same layout.</p>
      <Shot name="layout" alt="The Room layout page, with eight tables, two TVs, the teacher's desk and the interpreter" />
      <ul>
        <li><b>Move things:</b> drag any table or label.</li>
        <li><b>Change a table:</b> click it to change its number, switch between 4 and 6 seats, or remove it.</li>
        <li><b>TV view seats:</b> choose this, then click every seat with a good view of a TV. Green seats are marked.</li>
        <li><b>Interpreter view seats:</b> do the same for seats with a clear view of the interpreter.</li>
        <li><b>Save:</b> choose <b>Save layout</b> when you’re done. Charts you already made keep their old layout.</li>
      </ul>
      <p className="tip">The TV and interpreter seats start out as a guess. Please check them before your first shuffle.</p>

      <h2>2. Add your students</h2>
      <p>
        Open a class, choose <b>Students</b>, then <b>Paste a list</b>. Put one name on each line, as “First Last” or
        “Last, First”. Names are shortened to first name and last initial, and you can fix them before they’re saved.
      </p>
      <Shot name="students" alt="The Students page, with a row of details for each student" />
      <p>Changes save by themselves. These are the columns:</p>
      <table>
        <tbody>
          <tr><th>Say it like</th><td>How to pronounce the name. Shown on the chart.</td></tr>
          <tr><th>Other name</th><td>Another name the student uses or is listed under. Shown on the chart.</td></tr>
          <tr><th>IEP, 504, MLL, Language</th><td>Shown on the chart as small labels, with a legend for substitutes.</td></tr>
          <tr><th>Needs TV view, Needs interpreter</th><td>Seats the student only where you marked a good view.</td></tr>
          <tr><th>Progress</th><td>Seats students who need support beside students who are passing. Never shown on the chart.</td></tr>
          <tr><th>Gender</th><td>Used only to balance tables. Never shown on the chart.</td></tr>
          <tr><th>Pronouns</th><td>Shown on the chart only if you turn them on.</td></tr>
          <tr><th>Fixed seat</th><td>The student always sits in this seat.</td></tr>
          <tr><th>No seat</th><td>Keeps the student on the roster without a seat, such as someone who is always absent.</td></tr>
        </tbody>
      </table>

      <h2>3. Set your rules</h2>
      <p>Choose <b>Rules</b> in a class. Each class has its own.</p>
      <Shot name="rules" alt="The Rules page, with pairs of students to keep apart and seats to keep empty" />
      <p>To <b>keep two students apart</b>, pick both, choose how far apart, then choose <b>Add pair</b>:</p>
      <ul>
        <li><b>Different tables:</b> they never share a table.</li>
        <li><b>Out of view:</b> also not at tables directly beside, above or below each other, and not able to make eye contact.</li>
        <li><b>Opposite walls:</b> also facing opposite walls, with their backs to each other.</li>
      </ul>
      <p>
        You can also balance girls and boys at each table when possible, and click seats to <b>keep them empty</b>. To leave
        a whole table empty, click each of its seats.
      </p>

      <h2>4. Shuffle and make changes</h2>
      <p>
        Choose <b>Chart</b>, then <b>Shuffle seats</b>. Don’t like it? Choose <b>Shuffle again</b> as often as you want.
        Your draft doesn’t replace the chart you’re using until you mark it in use.
      </p>
      <Shot name="chart" alt="A seating chart where two students were swapped, with a red warning about a broken rule" />
      <ul>
        <li><b>Swap or move:</b> drag a student onto another student or an empty seat. You can also click one, then the other.</li>
        <li><b>Lock:</b> click a student, then <b>Lock seat</b>. They stay there when you shuffle again.</li>
        <li><b>Undo and Redo:</b> step back and forth through your changes. They’re forgotten when you leave the page.</li>
        <li><b>Red</b> means a rule is broken. <b>Yellow</b> means something is worth a look, such as repeat elbow partners. The box on the right explains why. You can keep the chart either way.</li>
      </ul>
      <p>
        If a shuffle can’t meet every rule, KidShuffler tells you which ones it broke. You can try again, change the rules,
        or use the chart anyway.
      </p>

      <h2>5. Mark the chart in use</h2>
      <p>
        When you start using a chart with your class, choose <b>Mark in use</b>. The chart you used before is saved as a
        past chart.
      </p>
      <p className="tip">
        <b>Don’t skip this step.</b> KidShuffler avoids repeat elbow partners by looking at the charts you marked in use.
        Elbow partners are the two students side by side on the same side of a table.
      </p>
      <p>
        You can still swap students on the chart in use. To see an old chart, pick it from the <b>Chart</b> list on the
        right. <b>Reuse as a new draft</b> starts a new chart from it.
      </p>

      <h2>6. Print</h2>
      <ul>
        <li><b>One class:</b> open its chart and choose <b>Print</b>.</li>
        <li><b>Every class:</b> choose <b>Print all</b> at the top right. It prints the chart in use for each class, or the draft if there isn’t one.</li>
        <li><b>What’s shown:</b> use the <b>Show on the chart</b> boxes to turn labels, pronunciation or pronouns on or off. This applies to every class.</li>
        <li><b>Save a PDF:</b> in Chrome’s print window, set <b>Destination</b> to <b>Save as PDF</b>.</li>
      </ul>
      <p className="tip">
        Printed charts can show IEP, 504 and language information, so keep them where students can’t see them. If a printer
        cuts off the edges, open <b>More settings</b> in the print window and lower the <b>Scale</b> a little.
      </p>

      <h2>7. Changes during the year</h2>
      <ul>
        <li><b>A student joins:</b> add them under <b>Students</b>. On the chart they appear under <b>Needs a seat</b>. Drag them to an empty seat. Nobody else moves.</li>
        <li><b>A student leaves:</b> choose <b>Remove</b> beside their name. Their seat opens up. Past charts still show them.</li>
        <li><b>A student changes class:</b> choose <b>Move</b> beside their name. Their details go with them, but keep-apart pairs and a fixed seat don’t.</li>
        <li><b>The year ends:</b> choose <b>Delete class</b> under <b>Students</b>. This permanently deletes its students and all its charts.</li>
      </ul>
    </article>
  );
}

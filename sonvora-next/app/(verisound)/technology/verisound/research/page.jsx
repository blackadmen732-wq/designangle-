import Frame from '@/components/verisound/Frame';
import { meta } from '@/components/verisound/meta';
import { BASE } from '@/components/verisound/lib';
export { viewport } from '@/components/verisound/meta';

export const metadata = meta('Research', 'What VERISOUND has measured, what it has not, and its limitations. No accuracy figure has been published.', '/research');

// Every statement here comes from the VERISOUND repository's own documents (docs/CORE.md,
// docs/EVALUATION.md), as of December 9, 2026. Nothing is rounded up or added.
export default function Page() {
  return (
    <Frame current="research">
      <section className="vs-page-head">
        <p className="vs-kicker">RESEARCH STATUS · DECEMBER 2026</p>
        <h1>No accuracy figure yet, and we will not show one until it is measured.</h1>
        <p>VERISOUND is in research and development. This page says what has been measured, what has not, and what has to happen before live analysis opens.</p>
      </section>

      <section className="vs-section">
        <h2>Measured accuracy</h2>
        <dl className="vs-rows">
          <div className="vs-row"><dt>Authenticity accuracy</dt><dd><strong>Not measured.</strong> There is no figure for how often VERISOUND is right about whether a recording was made by people or generated, so none is published.</dd></div>
          <div className="vs-row"><dt>CORE, the neural engine</dt><dd>The encoder worker, feature cache, classification head and screening policy are built and tested as software. <strong>No head has been trained.</strong> The training prerequisites are all still false.</dd></div>
          <div className="vs-row"><dt>Independent evaluation</dt><dd>Not done. Live analysis stays closed until it is.</dd></div>
        </dl>
      </section>

      <section className="vs-section">
        <h2>One small measurement that has been made</h2>
        <div className="vs-prose">
          <p>On December 5, 2026, the BreathLab breath detector used by one VERISOUND component was compared with VocalSet-Breath annotations on eight short clips from four singers (16 labelled breaths). It found 14 of the 16 breaths, with 14 unmatched predictions: 50.0% precision and 87.5% recall at a 200 ms onset tolerance. A simple energy heuristic found 4 of 16.</p>
          <p>This measures finding audible breaths in unaccompanied singing on a very small sample. It says nothing about whether a song was generated, and it is not an accuracy figure for VERISOUND.</p>
        </div>
      </section>

      <section className="vs-section">
        <h2>Proposed launch goals, not achieved</h2>
        <div className="vs-prose">
          <p>These are the targets the validation protocol sets. None has been reached or tested.</p>
          <ul>
            <li>Fewer than 1 in 1,000 independent human recordings wrongly flagged, with the upper 95% confidence bound also below 0.1%. Showing that takes about 3,000 independent human tracks with no false flags.</li>
            <li>At least 95% of recordings from known generators found.</li>
            <li>At least 85% of recordings from a generator held out of training found.</li>
          </ul>
        </div>
      </section>

      <section className="vs-section">
        <h2>Limitations</h2>
        <div className="vs-prose">
          <ul>
            <li>Every report is marked unverified. VERISOUND reports evidence; it does not decide authorship.</li>
            <li>Production choices such as Auto-Tune, vocoders, comping, breath removal and heavy mastering change the signals detectors read. The test set has to include them before any figure means anything.</li>
            <li>Instrumental recordings skip the breath and physiology measurements.</li>
            <li>New generators appear constantly. A result is only as current as the generators it was tested against.</li>
            <li>Listener votes, artist declarations and model predictions are never used as training labels.</li>
          </ul>
        </div>
      </section>

      <section className="vs-section">
        <h2>What has to happen before live analysis</h2>
        <dl className="vs-rows">
          <div className="vs-row"><dt>Data</dt><dd>Rights-cleared recordings whose origin is independently confirmed, split into training, validation and a frozen test set that includes generators held out of training.</dd></div>
          <div className="vs-row"><dt>Legal</dt><dd>Counsel review of the training data licences of the baseline detector and of the chosen encoder.</dd></div>
          <div className="vs-row"><dt>Training</dt><dd>Train a first CORE head on the frozen manifest, then run blind audits and compare it with the current baseline.</dd></div>
          <div className="vs-row"><dt>Evaluation</dt><dd>An independent evaluation of the results.</dd></div>
          <div className="vs-row"><dt>Approval</dt><dd>Explicit human approval. Only then does SONVORA open live keys and paid analysis.</dd></div>
        </dl>
        <p className="vs-quiet">Want to hear when this changes? <a href={`${BASE}/early-access`}>Request early access</a>.</p>
      </section>
    </Frame>
  );
}

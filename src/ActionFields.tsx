import type { ChangeEvent } from 'react';
import { actions, fields, type Step } from './actions.ts';

export default function ActionFields({
  step,
  change,
  suffix = '',
}: {
  step: Step;
  change?: (step: Step) => void;
  suffix?: string;
}) {
  return actions[step.kind].fields.map((key) => {
    const field = fields[key];
    const value = step[key] ?? '';
    const invalid = !field.valid(value);
    const props = {
      required: !field.valid(''),
      readOnly: !change,
      value,
      placeholder: field.placeholder,
      'aria-label': field.label + suffix,
      'aria-invalid': invalid,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change?.({ ...step, [key]: event.target.value }),
    };
    return (
      <label className="action-field" key={key}>
        {field.label}
        {key === 'pattern' ? (
          <textarea {...props} rows={5} />
        ) : (
          <input {...props} type={key === 'url' ? 'url' : 'text'} />
        )}
        {invalid ? (
          <small className="warn">{field.error}</small>
        ) : (
          change && <small>{field.hint}</small>
        )}
      </label>
    );
  });
}

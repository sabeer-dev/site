'use client';

import { Icon } from './Icons';
import { locationOptions, quickLocations } from '../data/catalog';

export default function LocationSection({ location, onLocation }) {
  const label = location === 'all' ? 'All locations' : location;
  const help = location === 'all'
    ? 'Showing sample food prices from all available demo locations. Selecting a city filters the catalogue below.'
    : `Showing sample food prices in ${label}. Change the selection any time to explore another area.`;

  const handleSubmit = (event) => {
    event.preventDefault();
    onLocation(location, true);
  };

  return (
    <section className="section location-section" id="location">
      <div className="container location-card">
        <div className="location-copy">
          <span className="section-tag"><Icon name="map-pin" /> Location</span>
          <h2>Find prices close to you</h2>
          <p>Choose a Nigerian state or city to focus the sample food catalogue on prices near you.</p>
          <div className="quick-locations" role="group" aria-label="Quick location choices">
            {quickLocations.map((item) => (
              <button
                key={item}
                className={`quick-location${location === item ? ' active' : ''}`}
                type="button"
                onClick={() => onLocation(item, true)}
              >
                {item === 'Abuja (FCT)' ? 'Abuja' : item}
              </button>
            ))}
          </div>
        </div>
        <form className="location-form" onSubmit={handleSubmit}>
          <label htmlFor="location-select">Select a Nigerian state or city</label>
          <div className="select-wrap">
            <Icon name="map-pin" />
            <select
              id="location-select"
              value={location}
              onChange={(event) => onLocation(event.target.value, false)}
            >
              <option value="all">All locations</option>
              {locationOptions.map((group) => (
                <optgroup key={group.group} label={group.group}>
                  {group.items.map((item) => <option key={item} value={item}>{item}</option>)}
                </optgroup>
              ))}
            </select>
            <Icon name="chevron-down" className="chevron" />
          </div>
          <button className="btn btn-primary" type="submit">
            See local prices <Icon name="arrow-right" />
          </button>
          <p className="form-help">{help}</p>
        </form>
      </div>
    </section>
  );
}

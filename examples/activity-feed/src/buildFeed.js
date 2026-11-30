const { formatFeedItem } = require('./formatFeedItem');

function buildFeed(events, profiles) {
  return events.map((event) => {
    const profile = profiles.find((item) => item.id === event.authorId);
    return formatFeedItem(event, profile);
  });
}

module.exports = { buildFeed };

function formatFeedItem(event, profile) {
  return {
    id: event.id,
    message: event.message,
    author: profile ? profile.name : 'Unknown author',
    createdAt: event.createdAt
  };
}
module.exports = { formatFeedItem };

const EventEmitter = require('events');

// Singleton event bus for server-wide notifications
class NotificationBus extends EventEmitter {}

module.exports = new NotificationBus();
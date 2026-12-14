# Backend development

Booking changes use MongoDB transactions. MongoDB must run as a replica set; a standalone `mongod` will reject these operations.

## Local Windows replica set

Open one PowerShell window and start an isolated development replica set:

```powershell
New-Item -ItemType Directory -Force C:\data\event-booking-rs0
mongod --replSet rs0 --port 27018 --dbpath C:\data\event-booking-rs0 --bind_ip 127.0.0.1
```

In another PowerShell window, initialize the set once:

```powershell
mongosh "mongodb://127.0.0.1:27018/admin" --eval "rs.initiate({`_id:'rs0',members:[{`_id:0,host:'127.0.0.1:27018'}]})"
```

Configure `.env` from `.env.example` and use the replica-set URI shown there. Install dependencies and start the API with:

```powershell
npm install
npm run dev
```

The booking-service integration test requires the dedicated local database named `event_booking_management_phase3_test`. It verifies this database name and local host before dropping the database during cleanup. Run it with:

```powershell
npm run test:booking
```

The test URI is configured by `TEST_MONGODB_URI` in `.env.example`; tests require a replica set.

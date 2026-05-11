// In-memory data stores + seed generators for the mock backend. State resets
// on every server start. Each store is a plain Map keyed by the resource id.

const { faker } = require('@faker-js/faker');

faker.seed(42); // deterministic seed for reproducible demo data

const stores = {
  // Manheim
  locations: new Map(),
  units: new Map(),
  consignments: new Map(),
  valuations: new Map(),     // keyed by VIN
  offerings: new Map(),
  purchases: new Map(),
  subscribers: new Map(),
  subscriptions: new Map(),
  titles: new Map(),
  reconOrders: new Map(),
  // Cox Bridge
  deals: new Map(),
  inventoryVehicles: new Map(),
  // VinSolutions
  vsOrganizations: new Map(),
  vsUsers: new Map(),
  vsContacts: new Map(),
  vsLeads: new Map(),
  vsAppointments: new Map(),
  vsTasks: new Map(),
  vsCalls: new Map(),
  vsWebhooks: new Map(),
  // KBB
  kbbVehicles: new Map(),
  // Dealertrack
  creditApplications: new Map(),
  titleTransactions: new Map(),
  // vAuto
  appraisals: new Map(),
  // Xtime
  serviceAppointments: new Map(),
};

function seedManheim() {
  const cities = [
    ['Atlanta', 'GA', 'USA', 'SE'],
    ['Dallas', 'TX', 'USA', 'SW'],
    ['Pittsburgh', 'PA', 'USA', 'NE'],
    ['Riverside', 'CA', 'USA', 'WC'],
    ['Detroit', 'MI', 'USA', 'MW'],
    ['Tampa', 'FL', 'USA', 'SE'],
    ['Toronto', 'ON', 'CAN', 'NA'],
  ];
  cities.forEach(([city, state, country, region], i) => {
    const id = `loc-${1000 + i}`;
    const locationCode = `${city.slice(0, 3).toUpperCase()}${i}`;
    stores.locations.set(id, {
      href: `https://api.manheim.com/locations/id/${id}`,
      locationType: 'AUCTION',
      operatedBy: 'MANHEIM',
      locationName: `Manheim ${city}`,
      locationCode,
      address: {
        address1: faker.location.streetAddress(),
        city,
        stateProvinceRegion: state,
        country,
        postalCode: faker.location.zipCode(),
        latitude: faker.location.latitude(),
        longitude: faker.location.longitude(),
      },
      contactPhone: faker.phone.number(),
      contact: { phone: faker.phone.number(), email: `${locationCode.toLowerCase()}@manheim.com` },
      timeZone: 'America/New_York',
      locationActive: true,
      numberOfLanes: faker.number.int({ min: 4, max: 24 }),
      auctionConverted: true,
      saleDays: ['Tuesday', 'Thursday'],
      visible: true,
      region,
    });
  });

  // Units + consignments + valuations
  const makes = ['Ford', 'Toyota', 'Honda', 'Chevrolet', 'Tesla', 'BMW', 'Nissan', 'Jeep'];
  const models = {
    Ford: ['F-150', 'Escape', 'Explorer', 'Mustang'],
    Toyota: ['Camry', 'Corolla', 'RAV4', 'Tacoma'],
    Honda: ['Civic', 'Accord', 'CR-V', 'Pilot'],
    Chevrolet: ['Silverado', 'Equinox', 'Tahoe', 'Malibu'],
    Tesla: ['Model 3', 'Model Y', 'Model S'],
    BMW: ['3 Series', '5 Series', 'X3', 'X5'],
    Nissan: ['Altima', 'Rogue', 'Pathfinder'],
    Jeep: ['Wrangler', 'Grand Cherokee', 'Cherokee'],
  };

  const locationIds = [...stores.locations.keys()];
  for (let i = 0; i < 25; i++) {
    const id = `unit-${2000 + i}`;
    const vin = faker.vehicle.vin();
    const make = faker.helpers.arrayElement(makes);
    const model = faker.helpers.arrayElement(models[make]);
    const year = faker.number.int({ min: 2018, max: 2025 });
    const odometer = faker.number.int({ min: 5000, max: 110000 });
    const locId = faker.helpers.arrayElement(locationIds);
    const accountNumber = `5${faker.number.int({ min: 100000, max: 999999 })}`;

    const unit = {
      href: `https://api.manheim.com/units/id/${id}`,
      type: 'PASSENGER_VEHICLE',
      vin,
      contact: {
        contactName: faker.person.fullName(),
        companyName: faker.company.name() + ' Auto',
        phone: faker.phone.number(),
        email: faker.internet.email(),
        manheimAccountNumber: accountNumber,
      },
      customerReferenceID: `REF-${faker.string.alphanumeric(8).toUpperCase()}`,
      description: {
        modelYear: year,
        make,
        model,
        trim: faker.helpers.arrayElement(['Base', 'SE', 'SEL', 'Limited', 'Sport', 'Touring']),
        exteriorColor: { code: 'WHT', description: faker.vehicle.color() },
        interiorColor: { code: 'BLK', description: 'Black' },
        transmission: faker.helpers.arrayElement(['AUTOMATIC', 'MANUAL', 'CVT']),
        driveType: faker.helpers.arrayElement(['FWD', 'AWD', '4WD', 'RWD']),
        doorCount: faker.helpers.arrayElement([2, 4]),
      },
      odometer: { reading: odometer, units: 'MILES', type: 'ACTUAL' },
      physicalLocation: { operatingLocation: { href: `https://api.manheim.com/locations/id/${locId}` } },
      active: true,
      manheimAccountNumber: accountNumber,
      createdOn: faker.date.recent({ days: 90 }).toISOString(),
      updatedOn: faker.date.recent({ days: 7 }).toISOString(),
    };
    stores.units.set(id, unit);

    // Consignment per unit
    const consId = `cons-${3000 + i}`;
    stores.consignments.set(consId, {
      href: `https://api.manheim.com/consignments/id/${consId}`,
      unit: { href: unit.href },
      checkInDate: faker.date.recent({ days: 30 }).toISOString(),
      status: faker.helpers.arrayElement(['ACTIVE', 'CHECKED_IN', 'CHECKED_OUT']),
      operatingLocation: { href: `https://api.manheim.com/locations/id/${locId}` },
      customerId: accountNumber,
      manheimAccountNumber: accountNumber,
      updatedOn: faker.date.recent({ days: 3 }).toISOString(),
      createdOn: faker.date.recent({ days: 30 }).toISOString(),
      offsite: false,
      referenceId: { workOrderNumber: `WO-${faker.number.int({ min: 100000, max: 999999 })}` },
    });

    // Valuation by VIN
    const wholesale = faker.number.int({ min: 6000, max: 65000 });
    stores.valuations.set(vin, {
      href: `https://api.manheim.com/valuations/vin/${vin}`,
      count: 1,
      items: [{
        id: `val-${i}`,
        edition: '2026-05-11',
        href: `https://api.manheim.com/valuations/vin/${vin}`,
        description: { year, make, model, trim: unit.description.trim },
        mileage: { adjustedAverage: odometer },
        adjustedPricing: {
          wholesale,
          wholesaleClean: Math.round(wholesale * 1.08),
          wholesaleAverage: wholesale,
          wholesaleRough: Math.round(wholesale * 0.88),
          retail: Math.round(wholesale * 1.25),
        },
        averageOdometer: odometer,
        averageGrade: 3.5,
        sampleSize: faker.number.int({ min: 5, max: 80 }),
        odometerUnits: 'MILES',
        currency: 'USD',
        bestMatch: true,
        country: 'USA',
        requestedDate: new Date().toISOString().slice(0, 10),
      }],
    });

    // Offering for some units
    if (i % 2 === 0) {
      const offerId = `off-${4000 + i}`;
      stores.offerings.set(offerId, {
        href: `https://api.manheim.com/offerings/ove/id/${offerId}`,
        unit: { href: unit.href },
        consignment: { href: `https://api.manheim.com/consignments/id/${consId}` },
        floorPrice: wholesale,
        startDate: faker.date.recent({ days: 5 }).toISOString(),
        endDate: faker.date.soon({ days: 5 }).toISOString(),
        offeringStatus: 'ACTIVE',
        saleKey: {
          saleYear: 2026,
          saleNumber: faker.number.int({ min: 1, max: 52 }),
          laneNumber: faker.number.int({ min: 1, max: 12 }),
          runNumber: faker.number.int({ min: 1, max: 200 }),
        },
        operatingLocation: { href: `https://api.manheim.com/locations/id/${locId}` },
      });
    }

    // Purchase for some sold units
    if (i % 3 === 0) {
      const purId = `pur-${5000 + i}`;
      stores.purchases.set(purId, {
        href: `https://api.manheim.com/orders/purchases/id/${purId}`,
        purchaseDate: faker.date.recent({ days: 14 }).toISOString(),
        purchasePrice: wholesale - faker.number.int({ min: 500, max: 2000 }),
        currency: 'USD',
        vehicleStatus: 'Available - Ready for Pickup',
        consignment: { unit: { ...unit.description, vin, odometerReading: odometer, odometerUnits: 'MILES' } },
        buyer: { dealerNumber: accountNumber, dealerName: 'Demo Buyer Auto Group', bidderBadge: 'B-12' },
      });
    }
  }
}

function seedBridge() {
  const dealers = ['DLR-001', 'DLR-002', 'DLR-003', 'DLR-004'];
  for (let i = 0; i < 15; i++) {
    const id = `deal-${6000 + i}`;
    const dealerId = faker.helpers.arrayElement(dealers);
    const sellingPrice = faker.number.int({ min: 18000, max: 65000 });
    const cashDown = faker.number.int({ min: 0, max: 7500 });
    const taxes = Math.round(sellingPrice * 0.08);
    const fees = faker.number.int({ min: 350, max: 1200 });
    const amountFinanced = sellingPrice + taxes + fees - cashDown;
    const apr = faker.number.float({ min: 3.99, max: 12.49, fractionDigits: 2 });
    const termMonths = faker.helpers.arrayElement([48, 60, 72, 84]);
    const monthlyPayment = Math.round((amountFinanced * (apr / 1200)) / (1 - Math.pow(1 + apr / 1200, -termMonths)));

    stores.deals.set(id, {
      id,
      dealerId,
      status: faker.helpers.arrayElement(['DRAFT', 'PENDING', 'APPROVED', 'FUNDED']),
      buyer: {
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
        email: faker.internet.email(),
        phone: faker.phone.number(),
      },
      pricing: { sellingPrice, taxes, fees, rebates: 0, cashDown, amountFinanced, apr, termMonths, monthlyPayment },
      financing: {
        lenderId: faker.helpers.arrayElement(['LEN-Wells', 'LEN-CapOne', 'LEN-Ally', 'LEN-Chase']),
        decision: faker.helpers.arrayElement(['PENDING', 'APPROVED', 'CONDITIONAL']),
      },
      createdAt: faker.date.recent({ days: 30 }).toISOString(),
      updatedAt: faker.date.recent({ days: 2 }).toISOString(),
    });

    // Inventory vehicles linked to deals
    const ivId = `iv-${7000 + i}`;
    stores.inventoryVehicles.set(ivId, {
      id: ivId,
      dealerId,
      vin: faker.vehicle.vin(),
      stockNumber: `S${faker.number.int({ min: 10000, max: 99999 })}`,
      condition: faker.helpers.arrayElement(['NEW', 'USED', 'CPO']),
      status: 'IN_STOCK',
      listPrice: sellingPrice + faker.number.int({ min: 0, max: 3000 }),
      internetPrice: sellingPrice,
      odometer: faker.number.int({ min: 0, max: 60000 }),
      description: {
        modelYear: faker.number.int({ min: 2022, max: 2026 }),
        make: faker.vehicle.manufacturer(),
        model: faker.vehicle.model(),
        trim: 'SE',
      },
      images: Array.from({ length: 3 }, () => faker.image.url()),
      listedAt: faker.date.recent({ days: 21 }).toISOString(),
      updatedAt: faker.date.recent({ days: 1 }).toISOString(),
    });
  }
}

function seedVinSolutions() {
  // Organizations (rooftops)
  const roofTops = ['Demo Honda', 'Sunshine Toyota', 'Apex Ford', 'Cascade Chevrolet'];
  roofTops.forEach((name, i) => {
    const id = `vs-org-${i + 1}`;
    stores.vsOrganizations.set(id, {
      id,
      name,
      externalDealerId: `DLR-${100 + i}`,
      status: 'ACTIVE',
      address: { address1: faker.location.streetAddress(), city: faker.location.city(), state: faker.location.state({ abbreviated: true }), country: 'USA', postalCode: faker.location.zipCode() },
      phone: faker.phone.number(),
      timeZone: 'America/New_York',
      brands: [name.split(' ')[1]],
      createdAt: faker.date.past({ years: 3 }).toISOString(),
      updatedAt: faker.date.recent({ days: 30 }).toISOString(),
    });
  });

  // Users — 3 per org
  const orgIds = [...stores.vsOrganizations.keys()];
  let uIdx = 0;
  for (const orgId of orgIds) {
    for (const role of ['SALES', 'BDC', 'MANAGER']) {
      const id = `vs-user-${++uIdx}`;
      stores.vsUsers.set(id, {
        id,
        organizationId: orgId,
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
        email: faker.internet.email(),
        phone: faker.phone.number(),
        role,
        status: 'ACTIVE',
        ilm: { availableForRoundRobin: role === 'SALES', dailyLeadCap: 12, specialties: [] },
        createdAt: faker.date.past({ years: 2 }).toISOString(),
        updatedAt: faker.date.recent({ days: 10 }).toISOString(),
      });
    }
  }

  // Contacts + Leads + Appointments + Tasks + Calls
  const userIds = [...stores.vsUsers.keys()];
  const sources = ['AutoTrader', 'Cars.com', 'KBB.com', 'OEM Website', 'Walk-in', 'Phone-Up', 'Referral'];
  for (let i = 0; i < 30; i++) {
    const orgId = faker.helpers.arrayElement(orgIds);
    const cid = `vs-contact-${8000 + i}`;
    const first = faker.person.firstName();
    const last = faker.person.lastName();
    const ownerId = faker.helpers.arrayElement(userIds.filter((u) => stores.vsUsers.get(u).organizationId === orgId));
    stores.vsContacts.set(cid, {
      id: cid,
      organizationId: orgId,
      ownerUserId: ownerId,
      firstName: first,
      lastName: last,
      email: faker.internet.email({ firstName: first, lastName: last }),
      mobilePhone: faker.phone.number(),
      preferredContactMethod: faker.helpers.arrayElement(['EMAIL', 'SMS', 'CALL']),
      address: { address1: faker.location.streetAddress(), city: faker.location.city(), state: faker.location.state({ abbreviated: true }), country: 'USA', postalCode: faker.location.zipCode() },
      status: 'ACTIVE',
      doNotEmail: false,
      doNotCall: false,
      doNotText: false,
      source: faker.helpers.arrayElement(sources),
      tags: faker.helpers.arrayElements(['vip', 'cold', 'cash-buyer', 'service-customer', 'sold-2024'], { min: 0, max: 2 }),
      createdAt: faker.date.past({ years: 1 }).toISOString(),
      updatedAt: faker.date.recent({ days: 14 }).toISOString(),
    });

    // Lead per contact
    const leadId = `vs-lead-${9000 + i}`;
    stores.vsLeads.set(leadId, {
      id: leadId,
      organizationId: orgId,
      contactId: cid,
      ownerUserId: ownerId,
      status: faker.helpers.arrayElement(['NEW', 'WORKING', 'CONTACTED', 'APPT_SET', 'SOLD', 'LOST']),
      source: faker.helpers.arrayElement(sources),
      sourceCategory: 'THIRD_PARTY',
      leadType: 'SALES',
      vehicleOfInterest: {
        id: `voi-${i}`,
        vin: faker.vehicle.vin(),
        condition: 'USED',
        year: faker.number.int({ min: 2020, max: 2026 }),
        make: faker.vehicle.manufacturer(),
        model: faker.vehicle.model(),
        listPrice: faker.number.int({ min: 15000, max: 65000 }),
      },
      receivedAt: faker.date.recent({ days: 30 }).toISOString(),
    });

    // Appointment for some leads
    if (i % 2 === 0) {
      const apptId = `vs-appt-${10000 + i}`;
      stores.vsAppointments.set(apptId, {
        id: apptId,
        organizationId: orgId,
        contactId: cid,
        leadId,
        ownerUserId: ownerId,
        scheduledFor: faker.date.soon({ days: 14 }).toISOString(),
        durationMinutes: 60,
        type: 'SALES',
        status: faker.helpers.arrayElement(['SCHEDULED', 'CONFIRMED']),
        location: 'Showroom',
        notes: faker.lorem.sentence(),
        createdAt: faker.date.recent({ days: 3 }).toISOString(),
        updatedAt: faker.date.recent({ days: 1 }).toISOString(),
      });
    }

    // Task
    const taskId = `vs-task-${11000 + i}`;
    stores.vsTasks.set(taskId, {
      id: taskId,
      organizationId: orgId,
      contactId: cid,
      leadId,
      assignedUserId: ownerId,
      subject: faker.helpers.arrayElement(['Follow up on test drive', 'Send pricing email', 'Confirm trade-in details', 'Call back this afternoon']),
      description: faker.lorem.sentence(),
      dueAt: faker.date.soon({ days: 5 }).toISOString(),
      status: faker.helpers.arrayElement(['OPEN', 'COMPLETED']),
      priority: faker.helpers.arrayElement(['LOW', 'NORMAL', 'HIGH']),
      category: faker.helpers.arrayElement(['CALL', 'EMAIL', 'TEXT', 'FOLLOW_UP']),
      createdAt: faker.date.recent({ days: 7 }).toISOString(),
    });

    // Call detail for ~half
    if (i % 2 === 1) {
      const callId = `vs-call-${12000 + i}`;
      const start = faker.date.recent({ days: 7 });
      const end = new Date(start.getTime() + faker.number.int({ min: 60, max: 600 }) * 1000);
      stores.vsCalls.set(callId, {
        callId,
        organizationId: orgId,
        contactId: cid,
        leadId,
        userId: ownerId,
        startedAt: start.toISOString(),
        endedAt: end.toISOString(),
        durationSeconds: Math.round((end - start) / 1000),
        direction: faker.helpers.arrayElement(['INBOUND', 'OUTBOUND']),
        callerNumber: faker.phone.number(),
        receiverNumber: faker.phone.number(),
        trackingNumber: faker.phone.number(),
        outcome: faker.helpers.arrayElement(['ANSWERED', 'VOICEMAIL', 'MISSED']),
        recordingUrl: `https://api.vinsolutions.com/vinsolutions/call-details/${callId}/recording`,
      });
    }
  }
}

function seedKbb() {
  const vehicles = [
    [12345, 'Toyota', 'Camry', 'LE', 'Sedan', 2024, 27000, 25500],
    [12346, 'Toyota', 'Camry', 'XLE', 'Sedan', 2024, 32500, 30750],
    [12347, 'Honda', 'Civic', 'Sport', 'Sedan', 2024, 26000, 24300],
    [12348, 'Honda', 'CR-V', 'EX-L', 'SUV', 2024, 35500, 33200],
    [12349, 'Ford', 'F-150', 'XLT', 'Pickup', 2024, 48000, 44600],
    [12350, 'Ford', 'Mustang', 'GT', 'Coupe', 2024, 42000, 39200],
    [12351, 'Tesla', 'Model 3', 'Long Range', 'Sedan', 2024, 47000, null],
    [12352, 'Chevrolet', 'Silverado 1500', 'LT', 'Pickup', 2024, 50500, 47100],
  ];
  vehicles.forEach(([vehicleId, make, model, trim, body, year, msrp, invoice]) => {
    stores.kbbVehicles.set(String(vehicleId), {
      vehicleId, year, makeName: make, modelName: model, trimName: trim, bodyStyle: body,
      engine: '2.5L I4', transmission: '8-Speed Automatic', drivetrain: 'FWD', fuelType: 'Gasoline',
      msrp, invoice: invoice ?? msrp * 0.93,
    });
  });
}

function seedMisc() {
  // Dealertrack credit applications
  for (let i = 0; i < 8; i++) {
    const id = `app-${13000 + i}`;
    stores.creditApplications.set(id, {
      applicationId: id,
      dealerId: `DLR-${faker.number.int({ min: 1, max: 4 }).toString().padStart(3, '0')}`,
      applicant: {
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
        email: faker.internet.email(),
        phone: faker.phone.number(),
        dateOfBirth: faker.date.birthdate({ min: 21, max: 65, mode: 'age' }).toISOString().slice(0, 10),
      },
      financingRequest: {
        amountRequested: faker.number.int({ min: 15000, max: 70000 }),
        cashDown: faker.number.int({ min: 0, max: 10000 }),
        termMonths: faker.helpers.arrayElement([48, 60, 72, 84]),
      },
      consent: { ecoaConsent: true, creditPullAuthorized: true, authorizedAt: faker.date.recent({ days: 7 }).toISOString() },
    });
  }

  // vAuto appraisals
  for (let i = 0; i < 10; i++) {
    const id = `appraisal-${14000 + i}`;
    stores.appraisals.set(id, {
      appraisalId: id,
      dealerId: `DLR-${faker.number.int({ min: 1, max: 4 }).toString().padStart(3, '0')}`,
      appraiser: faker.person.fullName(),
      vin: faker.vehicle.vin(),
      odometer: faker.number.int({ min: 10000, max: 130000 }),
      condition: faker.helpers.arrayElement(['Excellent', 'Good', 'Fair']),
      wholesale: faker.number.int({ min: 5000, max: 35000 }),
      retail: faker.number.int({ min: 8000, max: 45000 }),
      notes: faker.lorem.sentence(),
      createdAt: faker.date.recent({ days: 14 }).toISOString(),
    });
  }

  // Xtime service appointments
  for (let i = 0; i < 12; i++) {
    const id = `svc-appt-${15000 + i}`;
    stores.serviceAppointments.set(id, {
      appointmentId: id,
      dealerId: `DLR-${faker.number.int({ min: 1, max: 4 }).toString().padStart(3, '0')}`,
      customer: { firstName: faker.person.firstName(), lastName: faker.person.lastName(), email: faker.internet.email(), phone: faker.phone.number() },
      vehicle: { vin: faker.vehicle.vin(), year: faker.number.int({ min: 2018, max: 2025 }), make: faker.vehicle.manufacturer(), model: faker.vehicle.model(), odometer: faker.number.int({ min: 5000, max: 100000 }) },
      scheduledFor: faker.date.soon({ days: 7 }).toISOString(),
      operations: [{ operationCode: 'OIL-CHG', description: 'Oil change' }],
      advisor: faker.person.fullName(),
      status: faker.helpers.arrayElement(['SCHEDULED', 'CONFIRMED', 'CHECKED_IN']),
    });
  }
}

function seedAll() {
  seedManheim();
  seedBridge();
  seedVinSolutions();
  seedKbb();
  seedMisc();
}

module.exports = { stores, seedAll };

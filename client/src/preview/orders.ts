import type { OrderPage } from '../types/order.types'

// Static examples for layout review only. No backend records or session data.
export const examplePage: OrderPage = {
  page: 1,
  pageSize: 10,
  total: 32,
  plantTimeZone: 'Asia/Shanghai',
  items: [
    { id: 1024, productName: 'Precision gear shaft', quantity: 240, status: 'In Progress', dueDate: '2027-01-12', priorityScore: 87 },
    { id: 1026, productName: 'Hydraulic valve body', quantity: 150, status: 'Pending', dueDate: '2027-01-12', priorityScore: 83 },
    { id: 1021, productName: 'Aluminum enclosure', quantity: 500, status: 'Completed', dueDate: '2027-01-13', priorityScore: 76 },
    { id: 1028, productName: 'Mounting bracket', quantity: 320, status: 'Pending', dueDate: '2027-01-14', priorityScore: 74 },
    { id: 1030, productName: 'Motor housing', quantity: 80, status: 'In Progress', dueDate: '2027-01-15', priorityScore: 67 },
    { id: 1027, productName: 'Bearing assembly', quantity: 200, status: 'In Progress', dueDate: '2027-01-16', priorityScore: 64 },
    { id: 1029, productName: 'Cooling fan blade', quantity: 125, status: 'Completed', dueDate: '2027-01-17', priorityScore: 59 },
    { id: 1031, productName: 'Stainless steel flange', quantity: 60, status: 'Pending', dueDate: '2027-01-18', priorityScore: 55 },
    { id: 1032, productName: 'Control panel frame', quantity: 45, status: 'Pending', dueDate: '2027-01-19', priorityScore: 50 },
    { id: 1033, productName: 'Pump impeller', quantity: 90, status: 'Completed', dueDate: '2027-01-21', priorityScore: 48 },
  ],
}

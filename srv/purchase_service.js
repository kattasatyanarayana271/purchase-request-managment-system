const cds = require('@sap/cds');

module.exports = cds.service.impl(async function () {

    const { PurchaseRequests, StatusHistories } = this.entities;

    // ==============================
    // Generate Purchase Request Number
    // ==============================
    this.before('CREATE', 'PurchaseRequests', async (req) => {

        const year = new Date().getFullYear();

        const records = await SELECT.from(PurchaseRequests)
            .where({
                purchaseRequestNumber: { like: `PR-${year}-%` }
            });

        req.data.purchaseRequestNumber =
            `PR-${year}-${String(records.length + 1).padStart(6, '0')}`;
    });

// Purchase Request Validation
// ==============================
this.before(['CREATE', 'UPDATE'], 'PurchaseRequests', (req) => {

    // Department Validation
    const validDepartments = [
        'Finance',
        'HR',
        'Procurement',
        'IT',
        'Manufacturing'
    ];

    if (
        req.data.department &&
        !validDepartments.includes(req.data.department)
    ) {
        return req.error(
            400,
            'Invalid Department. Allowed values are: Finance, HR, Procurement, IT, Manufacturing.'
        );
    }

    // Request Date Validation
    if (req.data.requestDate) {

        const requestDate = new Date(req.data.requestDate);
        const today = new Date();

        requestDate.setHours(0, 0, 0, 0);
        today.setHours(0, 0, 0, 0);

        const diffDays = (today - requestDate) / 86400000;

        if (diffDays > 30) {
            return req.error(
                400,
                'Request Date cannot be more than 30 days old.'
            );
        }
    }

    // No Items
    if (!req.data.items?.length) {
        return;
    }

    let totalAmount = 0;

    const materialNumbers = new Set();

    for (const item of req.data.items) {

        const materialNumber = item.materialNumber?.trim();
        const description = item.description?.trim();
        const quantity = Number(item.quantity || 0);
        const unitPrice = Number(item.unitPrice || 0);

        // ==================================
        // Rule 7 - Duplicate Material Number
        // ==================================
        if (!materialNumber) {
            return req.error(
                400,
                'Material Number is mandatory.'
            );
        }

        if (materialNumbers.has(materialNumber)) {
            return req.error(
                400,
                `Duplicate Material Number '${materialNumber}' is not allowed within the same Purchase Request.`
            );
        }

        materialNumbers.add(materialNumber);

        // ==================================
        // Rule 13 - Material Description
        // ==================================
        if (!description) {
            return req.error(
                400,
                'Material Description cannot be empty.'
            );
        }

        if (description.length < 10) {
            return req.error(
                400,
                'Material Description should contain at least 10 characters.'
            );
        }

        // ==================================
        // Rule 14 - Quantity Validation
        // ==================================
        if (quantity <= 0) {
            return req.error(
                400,
                'Quantity should be greater than 0.'
            );
        }

        if (quantity > 100) {
            return req.error(
                400,
                'Quantity cannot exceed 100.'
            );
        }

        // ==================================
        // Rule 15 - Unit Price Validation
        // ==================================
        if (unitPrice <= 0) {
            return req.error(
                400,
                'Unit Price should be greater than 0.'
            );
        }

        if (unitPrice >= 100000) {
            return req.error(
                400,
                'Unit Price should be less than ₹100000.'
            );
        }

        // ==================================
        // Rule 16 - Tax Calculation
        // ==================================
        item.netAmount = quantity * unitPrice;

        item.tax = item.netAmount * 0.18;

        item.grossAmount = item.netAmount + item.tax;

        item.totalPrice = item.grossAmount;

        totalAmount += item.grossAmount;
    }

    // ==================================
    // Header Total Amount
    // ==================================
    req.data.totalAmount = totalAmount;

    // ==================================
    // Rule 17 - Approver Mandatory
    // ==================================
    if (
        totalAmount > 50000 &&
        (!req.data.approver || req.data.approver.trim() === '')
    ) {
        return req.error(
            400,
            'Approver is mandatory when Total Amount exceeds ₹50,000.'
        );
    }

    // ==================================
    // Rule 23 - Minimum Amount
    // ==================================
    if (totalAmount <= 100) {
        return req.error(
            400,
            'Purchase Request Total Amount must be greater than ₹100.'
        );
    }

    // ==================================
    // Rule 8 - Maximum 20 Items
    // ==================================
    if (req.data.items.length > 20) {
        return req.error(
            400,
            'A Purchase Request can contain a maximum of 20 items.'
        );
    }

});
// ==============================
// Create Status History
// ==============================
const createHistory = async (ID, newStatus, user) => {

    const purchaseRequest = await SELECT.one
        .from(PurchaseRequests)
        .where({ ID });

    if (!purchaseRequest) return;

    await INSERT.into(StatusHistories).entries({

        request_ID: ID,

        purchaseRequestNumber: purchaseRequest.purchaseRequestNumber,

        oldStatus: purchaseRequest.status,

        newStatus: newStatus,

        userName: user || 'SYSTEM',

        timestamp: new Date()

    });

};
// ==============================
// Submit Request
// ==============================
this.on('submitRequest', async (req) => {

    const { ID } = req.params[0];

    const purchaseRequest = await SELECT.one
        .from(PurchaseRequests)
        .where({ ID })
        .columns(p => {
            p('*');
            p.items('*');
        });

    if (!purchaseRequest?.items?.length) {
        return req.error(
            400,
            'Purchase Request cannot be submitted without at least one Item.'
        );
    }

    await createHistory(
        ID,
        'Submitted',
        req.user?.id
    );

    await UPDATE(PurchaseRequests)
        .set({
            status: 'Submitted'
        })
        .where({ ID });

    req.info('Purchase Request Submitted Successfully.');

    return purchaseRequest;
});
// ==============================
// Cancel Request
// ==============================
this.on('cancelRequest', async (req) => {

    const { ID } = req.params[0];

    await createHistory(
        ID,
        'Cancelled',
        req.user?.id
    );

    await UPDATE(PurchaseRequests)
        .set({
            status: 'Cancelled'
        })
        .where({ ID });

    req.info('Purchase Request Cancelled Successfully.');

});


// ==============================
// Approve Request
// Rule 19 - Comments Optional
// ==============================
// ==============================
// Approve Request
// Rule 19 - Approval Comments Optional
// ==============================
this.on('approveRequest', async (req) => {

    const { ID } = req.params[0];

    await createHistory(
        ID,
        'Approved',
        req.user?.id
    );

    await UPDATE(PurchaseRequests)
        .set({
            status: 'Approved'
        })
        .where({ ID });

    req.info('Purchase Request Approved Successfully.');

});


// ==============================
// Reject Request
// Rule 18 - Comments Mandatory
// ==============================
// ==============================
// Reject Request
// Rule 18 - Rejection Comments Mandatory
// ==============================
this.on('rejectRequest', async (req) => {

    const { ID } = req.params[0];

    const comments = req.data.comments?.trim();

    if (!comments) {
        return req.error(
            400,
            'Rejection comments are mandatory.'
        );
    }

    if (comments.length < 20) {
        return req.error(
            400,
            'Rejection comments must contain at least 20 characters.'
        );
    }

    await createHistory(
        ID,
        'Rejected',
        req.user?.id
    );

    await UPDATE(PurchaseRequests)
        .set({
            status: 'Rejected'
        })
        .where({ ID });

    req.info('Purchase Request Rejected Successfully.');

});

});
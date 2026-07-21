const cds = require('@sap/cds');

module.exports = cds.service.impl(async function () {

    const { PurchaseRequests, StatusHistories, AuditLogs } = this.entities;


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
    this.after('CREATE', 'PurchaseRequests', async (data, req) => {

        await INSERT.into(AuditLogs).entries({

            request_ID: data.ID,

            purchaseRequestNumber: data.purchaseRequestNumber,

            createdBy: req.user.id,

            createdAt: new Date()

        });

    });
    this.before('UPDATE', 'PurchaseRequests', async (req) => {

        const { ID } = req.data;

        await UPDATE(AuditLogs)
            .set({

                modifiedBy: req.user.id,

                modifiedAt: new Date()

            })
            .where({ request_ID: ID });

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
        if (totalAmount <= 10000) {
            req.data.approver = 'Manager';
        } else if (totalAmount <= 50000) {
            req.data.approver = 'Senior Manager';
        } else {
            req.data.approver = 'Director';
        }




        // ==================================
        // Rule 17 - Approver Mandatory
        // ==================================
        // if (
        //     totalAmount > 50000 &&
        //     (!req.data.approver || req.data.approver.trim() === '')
        // ) {
        //     return req.error(
        //         400,
        //         'Approver is mandatory when Total Amount exceeds ₹50,000.'
        //     );
        // }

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
    this.after('CREATE', 'PurchaseRequests', async (data, req) => {

        await INSERT.into(AuditLogs).entries({

            request_ID: data.ID,
            purchaseRequestNumber: data.purchaseRequestNumber,
            createdBy: req.user.id,
            createdAt: new Date()

        });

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
                p.attachments('*');
            });

        if (!purchaseRequest) {
            return req.error(
                404,
                'Purchase Request not found.'
            );
        }

        if (purchaseRequest.status !== 'Draft') {
            return req.error(
                400,
                `Purchase Request with status '${purchaseRequest.status}' cannot be submitted. Only Draft requests can be submitted.`
            );
        }

        if (
            !purchaseRequest.items ||
            purchaseRequest.items.length === 0
        ) {
            return req.error(
                400,
                'Purchase Request cannot be submitted without at least one Item.'
            );
        }

        if (Number(purchaseRequest.totalAmount) > 100000) {

            if (
                !purchaseRequest.attachments ||
                purchaseRequest.attachments.length === 0
            ) {
                return req.error(
                    400,
                    'Supporting document attachment is mandatory when Total Amount exceeds ₹1,00,000.'
                );
            }

            const allowedExtensions = [
                'pdf',
                'jpg',
                'jpeg',
                'png'
            ];

            for (const attachment of purchaseRequest.attachments) {

                const fileName =
                    attachment.fileName ||
                    attachment.filename ||
                    '';

                const extension = fileName.includes('.')
                    ? fileName.split('.').pop().toLowerCase()
                    : '';

                if (
                    !extension ||
                    !allowedExtensions.includes(extension)
                ) {
                    return req.error(
                        400,
                        `Invalid attachment type '${fileName || 'Unknown'}'. Only PDF, JPG, JPEG and PNG files are allowed.`
                    );
                }

                const fileSize = Number(
                    attachment.fileSize ||
                    attachment.size ||
                    0
                );

                if (fileSize > 10 * 1024 * 1024) {
                    return req.error(
                        400,
                        `Attachment '${fileName}' exceeds the maximum allowed size of 10 MB.`
                    );
                }
            }
        }

        await createHistory(
            ID,
            'Submitted',
            req.user.id
        );

        await UPDATE(PurchaseRequests)
            .set({
                status: 'Submitted'
            })
            .where({ ID });

        await UPDATE(AuditLogs)
            .set({
                modifiedBy: req.user.id,
                modifiedAt: new Date()
            })
            .where({
                request_ID: ID
            });

        req.info(
            'Purchase Request Submitted Successfully.'
        );

        return await SELECT.one
            .from(PurchaseRequests)
            .where({ ID })
            .columns(p => {
                p('*');
                p.items('*');
                p.attachments('*');
                p.auditLog('*');
            });
    });
    // ==============================
    // ==============================
    // Cancel Request
    // ==============================
    this.on('cancelRequest', async (req) => {

        const { ID } = req.params[0];

        const purchaseRequest = await SELECT.one
            .from(PurchaseRequests)
            .where({ ID });

        if (!purchaseRequest) {
            return req.error(
                404,
                'Purchase Request not found.'
            );
        }

        const allowedStatuses = ['Draft', 'Submitted'];

        if (!allowedStatuses.includes(purchaseRequest.status)) {
            return req.error(
                400,
                `Purchase Request with status '${purchaseRequest.status}' cannot be cancelled. Only Draft and Submitted requests can be cancelled.`
            );
        }

        await createHistory(
            ID,
            'Cancelled',
            req.user.id
        );

        await UPDATE(PurchaseRequests)
            .set({
                status: 'Cancelled'
            })
            .where({ ID });

        await UPDATE(AuditLogs)
            .set({
                modifiedBy: req.user.id,
                modifiedAt: new Date()
            })
            .where({ request_ID: ID });

        req.info('Purchase Request Cancelled Successfully.');

        return await SELECT.one
            .from(PurchaseRequests)
            .where({ ID });
    });


    // ==============================
    // Approve Request
    // ==============================
    this.on('approveRequest', async (req) => {

        const { ID } = req.params[0];

        const purchaseRequest = await SELECT.one
            .from(PurchaseRequests)
            .where({ ID });

        if (!purchaseRequest) {
            return req.error(
                404,
                'Purchase Request not found.'
            );
        }

        if (purchaseRequest.status !== 'Submitted') {
            return req.error(
                400,
                `Purchase Request with status '${purchaseRequest.status}' cannot be approved. Only Submitted requests can be approved.`
            );
        }

        await createHistory(
            ID,
            'Approved',
            req.user.id
        );

        await UPDATE(PurchaseRequests)
            .set({
                status: 'Approved'
            })
            .where({ ID });

        await UPDATE(AuditLogs)
            .set({
                approvedBy: req.user.id,
                approvedAt: new Date(),
                modifiedBy: req.user.id,
                modifiedAt: new Date()
            })
            .where({ request_ID: ID });

        req.info('Purchase Request Approved Successfully.');

        return await SELECT.one
            .from(PurchaseRequests)
            .where({ ID });
    });


    // ==============================
    // Reject Request
    // ==============================
    this.on('approveRequest', async (req) => {

        const { ID } = req.params[0];

        const purchaseRequest = await SELECT.one
            .from(PurchaseRequests)
            .where({ ID });

        if (!purchaseRequest) {
            return req.error(
                404,
                'Purchase Request not found.'
            );
        }

        if (purchaseRequest.status !== 'Submitted') {
            return req.error(
                400,
                `Purchase Request with status '${purchaseRequest.status}' cannot be approved. Only Submitted requests can be approved.`
            );
        }

        await createHistory(
            ID,
            'Approved',
            req.user.id
        );

        await UPDATE(PurchaseRequests)
            .set({
                status: 'Approved'
            })
            .where({ ID });

        await UPDATE(AuditLogs)
            .set({
                approvedBy: req.user.id,
                approvedAt: new Date(),
                modifiedBy: req.user.id,
                modifiedAt: new Date()
            })
            .where({ request_ID: ID });

        req.info('Purchase Request Approved Successfully.');

        return await SELECT.one
            .from(PurchaseRequests)
            .where({ ID });
    });
    this.before('CREATE', 'PurchaseItems', async (req) => {

    const requestID = req.data.request_ID;

    if (!requestID) {
        return;
    }

    const existingItems = await SELECT
        .from(PurchaseItems)
        .where({
            request_ID: requestID
        });

    if (existingItems.length >= 20) {
        return req.reject(
            400,
            'Maximum 20 items are allowed for one Purchase Request.'
        );
    }
});

});
using PurchaseService from './purchase_service';

annotate PurchaseService.PurchaseRequests with @UI.LineItem : [
    { Value : purchaseRequestNumber, Label : 'PR No' },
    { Value : requesterName, Label : 'Requester' },
    { Value : department, Label : 'Department' },
    { Value : requestDate, Label : 'Request Date' },
    { Value : currency, Label : 'Currency' },
    { Value : totalAmount, Label : 'Total Amount' },
    { Value : status, Label : 'Status' },
    { Value : approver, Label : 'Approver' },
];

annotate PurchaseService.PurchaseRequests with @UI.Facets : [
    {
        $Type  : 'UI.ReferenceFacet',
        Label  : 'Header Details',
        Target : '@UI.Identification'
    },
    {
        $Type  : 'UI.ReferenceFacet',
        Label  : 'Item Details',
        Target : 'items/@UI.LineItem#Items'
    },
    {
    $Type  : 'UI.ReferenceFacet',
    Label  : 'Audit Log',
    Target : 'auditLog/@UI.Identification'
    },
];
annotate PurchaseService.PurchaseRequests with @UI.Identification : [

    { Value : purchaseRequestNumber, Label : 'PR No' },
    { Value : requesterName, Label : 'Requester' },
    { Value : department, Label : 'Department' },
    { Value : requestDate, Label : 'Request Date' },
    { Value : currency, Label : 'Currency' },
    { Value : totalAmount, Label : 'Total Amount' },
    { Value : status, Label : 'Status' },
    { Value : approver, Label : 'Approver' },

    {
        $Type  : 'UI.DataFieldForAction',
        Action : 'PurchaseService.submitRequest',
        Label  : 'Submit Request'
    },

    {
        $Type  : 'UI.DataFieldForAction',
        Action : 'PurchaseService.cancelRequest',
        Label  : 'Cancel Request'
    },

    {
        $Type  : 'UI.DataFieldForAction',
        Action : 'PurchaseService.approveRequest',
        Label  : 'Approve Request'
    },

    {
        $Type  : 'UI.DataFieldForAction',
        Action : 'PurchaseService.rejectRequest',
        Label  : 'Reject Request'
    }
];

annotate PurchaseService.PurchaseItems with @UI.LineItem #Items : [
    { Value : materialNumber, Label : 'Material Number' },
    { Value : description, Label : 'Description' },
    { Value : quantity, Label : 'Quantity' },
    { Value : unitPrice, Label : 'Unit Price' },
    { Value : totalPrice, Label : 'Total Price' },
     { Value : netAmount, Label : 'Net Amount' },
    { Value : grossAmount, Label : 'Gross Amount' }
];
annotate PurchaseService.AuditLogs with @UI.Identification : [

    { Value : createdBy, Label : 'Created By' },
    { Value : createdAt, Label : 'Created At' },

    { Value : modifiedBy, Label : 'Modified By' },
    { Value : modifiedAt, Label : 'Modified At' },

    { Value : approvedBy, Label : 'Approved By' },
    { Value : approvedAt, Label : 'Approved At' },

    { Value : rejectedBy, Label : 'Rejected By' },
    { Value : rejectedAt, Label : 'Rejected At' }

];

annotate PurchaseService.PurchaseItems with @UI.Facets : [
    {
        $Type  : 'UI.ReferenceFacet',
        Label  : 'Item Information',
        Target : '@UI.Identification'
    }
];

annotate PurchaseService.PurchaseItems with @UI.Identification : [
    { Value : materialNumber, Label : 'Material Number' },
    { Value : description, Label : 'Description' },
    { Value : quantity, Label : 'Quantity' },
    { Value : unitPrice, Label : 'Unit Price' },
    { Value : totalPrice, Label : 'Total Price' },
     { Value : netAmount, Label : 'Net Amount' },
    { Value : grossAmount, Label : 'Gross Amount' }
];

annotate PurchaseService.PurchaseRequests with {
    purchaseRequestNumber @Common.FieldControl : #ReadOnly;
    totalAmount           @Common.FieldControl : #ReadOnly;
    approver              @Common.FieldControl : #ReadOnly;
};

annotate PurchaseService.PurchaseItems with {
    totalPrice @Common.FieldControl : #ReadOnly;
    netAmount  @Common.FieldControl : #ReadOnly;
    grossAmount @Common.FieldControl : #ReadOnly;

};
// annotate PurchaseService.PurchaseRequests
// with @Capabilities.UpdateRestrictions : {
//     Updatable : editAllowed
// };
annotate PurchaseService.PurchaseRequests with @UI.SelectionFields : [

    department,
    status,
    requesterName,
    totalAmount,
    requestDate

];



annotate PurchaseService.PurchaseRequestAttachments with @(UI.LineItem: [
    {Value: fileName},
    {Value: mediaType},
    {Value: fileSize}
]);




namespace db;

using { cuid } from '@sap/cds/common';

using { Attachments } from '@cap-js/attachments';


entity PurchaseRequests : cuid {

    purchaseRequestNumber : String(20);
    requesterName         : String(100);
    department            : String(50);
    requestDate           : Date;
    currency              : String(5);
    totalAmount           : Decimal(15,2);
    status                : String(20) default 'Draft';
    approver              : String(100);
    editAllowed           : Boolean @Core.Computed;
    
    items        : Composition of many PurchaseItems
                     on items.request = $self;

    // attachments : Composition of many Attachments
    //     on attachments.request = $self;

    histories    : Composition of many StatusHistories
                     on histories.request = $self;
    auditLog : Composition of one AuditLogs
        on auditLog.request = $self;

    attachments : Composition of many Attachments;
}

entity PurchaseItems : cuid {

    request         : Association to PurchaseRequests;

    materialNumber  : String(40);
    description     : String(255);
    quantity        : Integer;
    unitPrice       : Decimal(15,2);
    netAmount       : Decimal(15,2);
    tax             : Decimal(15,2);
    grossAmount     : Decimal(15,2);
    totalPrice      : Decimal(15,2);
}



entity Notifications : cuid {

    purchaseRequestNumber : String(20);
    message               : String(500);
}

entity StatusHistories : cuid {

    request      : Association to PurchaseRequests;
    purchaseRequestNumber : String(20);
    oldStatus    : String(20);
    newStatus    : String(20);
    userName     : String(100);
    timestamp    : Timestamp;
}
entity AuditLogs : cuid {

    request                : Association to PurchaseRequests;

    purchaseRequestNumber  : String(20);

    createdBy              : String(100);
    createdAt              : Timestamp;

    modifiedBy             : String(100);
    modifiedAt             : Timestamp;

    approvedBy             : String(100);
    approvedAt             : Timestamp;

    rejectedBy             : String(100);
    rejectedAt             : Timestamp;
}
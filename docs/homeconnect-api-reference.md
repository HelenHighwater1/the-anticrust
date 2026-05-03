# https://api-docs.home-connect.com/quickstart/

Home Appliances

All

Select all

Air Conditioner

Cleaning Robot

Coffee Machine

Cook Processor

Cooktop

Dishwasher

Dryer

Freezer

Fridge Freezer

Hood

Microwave

Oven

Refrigerator

Warming Drawer

Washer

Washer Dryer

Wine Cooler

- The Home Connect API
- Quickstart

- Authorization

- Monitoring

- Controlling

- Introduction
- General

- Endpoints and Data Encoding

- Best Practices

- Supported Languages

- Rate Limiting

- API Errors

- Roles
- Authorization

- Authorization Scopes

- Authorization Code Grant Flow

- Device Flow

- Refreshing an Access Token

- Authorization Errors

- Fan Speed Mode Option
- Fan Speed Percentage Option
- Air Conditioner

- Suction Power Option
- Cleaning Mode Option
- Reference Map ID Option
- Cleaning Robot

- Hot Water Temperature Option
- Coffee Milk Ratio Option
- Multiple Beverages Option
- Flow Rate Option
- Bean Container Selection Option
- Coffee Temperature Option
- Fill Quantity Option
- Bean Amount Option
- Coffee Machine

- Cooktop

- Cook Processor

- Zeolite Dry Option
- Eco Dry Option
- Hygiene Plus Option
- Extra Dry Option
- Half Load Option
- Silence on Demand Option
- VarioSpeed Plus Option
- Brilliance Dry Option
- Intensive Zone Option
- Start in Relative Option
- Dishwasher

- Drying Target Option
- Dryer

- Freezer

- Fridge Freezer

- Intensive Level Option
- Venting Level Option
- Hood

- Start In Relative Option
- Duration Option
- Microwave

- Fast Pre-heat Option
- Duration Option
- Setpoint Temperature Option
- Oven

- Refrigerator

- Warming Level Option
- Warming Drawer

- Vario Perfect Option
- i-Dos 2 Active Option
- i-Dos 1 Active Option
- Finish in Relative Option
- Spin Speed Option
- Temperature Option
- Washer

- Washer Dryer

- Wine Cooler

- Remote Control Activation State
- States

- Remote Start Allowance State

- Local Control State

- Operation State

- Door State

- Door State Bottle Cooler

- Door State Chiller

- Door State Flex Compartment

- Door State Freezer

- Door State Refrigerator

- Door State Wine Compartment

- Beverage Counters

- Battery Level

- Battery Charging State

- Charging Connection

- Camera State

- Last Selected Map

- Dust Box Inserted

- Lost

- Lifted

- Power State
- Settings

- Temperature Unit

- Liquid Volume Unit

- Child Lock

- Alarm Clock

- Cup Warmer

- Setpoint Temperature Refrigerator

- Setpoint Temperature Freezer

- Setpoint Temperature Bottle Cooler

- Setpoint Temperature Chiller

- Setpoint Temperature Wine Compartment

- Super Mode Refrigerator

- Super Mode Freezer

- Eco Mode

- Sabbath Mode

- Vacation Mode

- Fresh Mode

- Dispenser Enabled

- Door Assistant

- Door Assistant Force

- Door Assistant Timeout

- Door Assistant Trigger

- Current Map

- Names of Maps

- Cooling Light Brightness

- Cooling Light Power

- Functional Light

- Functional Light Brightness

- Functional Light Color Temperature Percent

- Functional Light Color Temperature

- Ambient Light

- Ambient Light Brightness

- Ambient Light Color

- Ambient Light Custom Color

- i-Dos 1 Base Level

- i-Dos 2 Base Level

- Introduction
- Images

- Get a list of available images

- Get a specific image

- Availability Matrix
- Events

- Program Changes

- Option Changes

- Program Progress Changes

- Program Progress Events

- Home Appliance State Changes

- Home Appliance Events

- Event Present State Enumeration

- Pause Program
- Commands

- Resume Program

- Open Door

- Partly Open Door

Exit Search

# Search Results

### Found 0 result(s) for ""

Search results are affected by your filter settings.

[Go to Developer Portal](https://developer.home-connect.com/)

[Sign In](https://developer.home-connect.com/user?destination=/docs/quickstart/)

Home Connect Developer Program

[Sign In](https://developer.home-connect.com/user?destination=/docs/quickstart/)

This page does NOT support Internet Explorer. Please use a modern browser like e.g. Google Chrome, Mozilla Firefox or Microsoft Edge.

Quickstart

# The Home Connect APICopied link to clipboard

This API provides access to home appliances connected to [Home Connect](https://home-connect.com/). Developers can use the Home Connect API to monitor and control these appliances. For instance, you could turn on your coffee machine and make your favorite cup of coffee. The following Quickstart guide will help you get started with exactly that.

## Simulator vs. Home Connect API

"But how can I test my application?" you're asking. Of course you can use your very own Home Connect home appliance, with the actual Home Connect API, if you own one. In case you don't, we also provide a virtual environment with simulated appliances. This allows you to jump-start your development and test your applications. Please note that some of the actions you are able to perform on the simulators are not possible through the real API. One example of this is opening/closing doors. [You can find the simulators here](https://developer.home-connect.com/simulator).

### Using the simulator

To use the simulator, log into your account and navigate to [Simulators](https://developer.home-connect.com/simulator). At the [Applications page](https://developer.home-connect.com/applications) you will find an existing application called API Web Client. As you progress through the guide use the Client ID of this application and a scope of CoffeeMaker.

#### Host

[https://simulator.home-connect.com](https://simulator.home-connect.com/)

### Using the real API

To experiment with the real API, you will have to create a new application. As you follow this guide please use the credentials of that specific application.

#### Host

[https://api.home-connect.com](https://api.home-connect.com/)

[https://api.home-connect.cn](https://api.home-connect.cn/)(Greater China)

# AuthorizationCopied link to clipboard

For your application to interact with home appliances it needs to get authorized by the API. We will guide you through the steps required to complete the OAuth 2.0 Authorization Code Grant Flow process. Successful authorization will result in the API responding with a JSON Web Token.

## Step 1: Get the Client ID

To get started, visit the [Home Connect Developer Portal](https://developer.home-connect.com/) and register an account. After registration please access the [application overview page](https://developer.home-connect.com/applications). Here you can find all your applications, including a predefined one called API Web Client.

Use the Client ID of the API Web Client application and insert it into the query string of the URL.

To start testing on a real appliance, you should [register an application](https://developer-staging.home-connect.com/applications/add) first. Please choose the Authorization Code Grant Flow and fill out all required fields. Once done, complete the query string in the URL with your application's details.

## Step 2: Authorization URL and Response

Next, call the authorize endpoint. Easiest way to do this is to copy the URL into your browser.

https://simulator.home-connect.com/security/oauth/authorize?response_type=code&client_id={client_id}&scope=IdentifyAppliance%20CoffeeMaker&redirect_uri={redirect_uri}

[Sign in to try it out](https://developer.home-connect.com/user?destination=/docs/quickstart/step2)

Copy to clipboard

https://api.home-connect.com/security/oauth/authorize?response_type=code&client_id={client_id}&scope={scope}&redirect_uri={redirect_uri}

[Try it out](https://api.home-connect.com/security/oauth/authorize?response_type=code&amp;client_id=&amp;scope=&amp;redirect_uri=)

Copy to clipboard

When prompted, log in with your Home Connect Account and grant access. The API will respond with a HTTP 302 redirect to the defined`redirect_uri`. A request parameter in this response will contain the authorization code.

### Response

```text
https://example.com/?code=eyJ4LWVudiI6IlBSRCIsImFsZyI6IlJTMjU2IiwieC1yZWciOiJFVSIsImtpZCI6IlMxIn&grant_type=authorization_code
```

## Step 3: Retrieve Token

Call the token endpoint including the authorization code obtained in previous step:

curl -X POST "https://simulator.home-connect.com/security/oauth/token" \ -H "Content-Type: application/x-www-form-urlencoded" \ --data-urlencode "client_id={client_id}" \ --data-urlencode "redirect_uri={redirect_uri}" \ --data-urlencode "grant_type=authorization_code" \ --data-urlencode "code={code}"

[Sign in to try it out](https://developer.home-connect.com/user?destination=/docs/quickstart/step2)

Copy to clipboard

curl -X POST "https://api.home-connect.com/security/oauth/token" \ -H "Content-Type: application/x-www-form-urlencoded" \ --data-urlencode "client_id={client_id}" \ --data-urlencode "client_secret={client_secret}" \ --data-urlencode "redirect_uri={redirect_uri}" \ --data-urlencode "grant_type=authorization_code" \ --data-urlencode "code={code}"

[Try it out](https://api-docs.home-connect.com/quickstart/)

Copy to clipboard

### Response

Expand source

```json
{
  "access_token": "eyJ4LWVudiI6IlBSRCIsImFsZyI6IlJTMjU2IiwieC1yZWciOiJFVSIsImtpZCI6IlMxIn0....",
  "token_type": "Bearer",
  "refresh_token": "eyJ4LXJlZyI6IkVVIiwieC1lbnYiOiJQUkQiLCJ0b2tlbiI6IjU4Y2QwMDkxLWM2N...",
  "expires_in": 86400,
  "id_token": "eyJ4LWVudiI6IlBSRCIsImFsZyI6IlJTMjU2IiwieC1yZWciOiJFVSIsImtpZCI6IlMxIn0...."
}
```

## Conclusion

You should now have a valid access token which enables you to use the API! For more detailed information about the authorization process visit the dedicated page.

# MonitoringCopied link to clipboard

There are a few common use cases when developing an application with the Home Connect API. Displaying live status information of home appliances is one of them. Let's find out how to do that.

## Step 1: Choose an Appliance to Use

To identify our home appliances, let us first request a list of all currently paired devices:

curl -X GET "https://simulator.home-connect.com/api/homeappliances" \ -H "Authorization: Bearer {access_token}"

[Sign in to try it out](https://developer.home-connect.com/user?destination=/docs/quickstart/step2)

Copy to clipboard

curl -X GET "https://api.home-connect.com/api/homeappliances" \ -H "Authorization: Bearer {access_token}"

[Try it out](https://api-docs.home-connect.com/quickstart/)

Copy to clipboard

Every home appliance has a unique id, a haId, which we can see in the response from the API. For next calls, make sure to replace`{haId}` placeholders with the one of your chosen appliance.

### Response

Expand source

```json
{
  "data": {
    "homeappliances": [
      {
        "name": "Washer Simulator",
        "brand": "SIEMENS",
        "vib": "HCS03WCH1",
        "connected": true,
        "type": "Washer",
        "enumber": "HCS03WCH1/03",
        "haId": "SIEMENS-HCS03WCH1-456227783F78"
      },
      {
        "name": "CoffeeMaker Simulator",
        "brand": "BOSCH",
        "vib": "HCS06COM1",
        "connected": true,
        "type": "CoffeeMaker",
        "enumber": "HCS06COM1/03",
        "haId": "BOSCH-HCS06COM1-1AE725ADAF8A"
      },
      {
        "name": "Dryer Simulator",
        "brand": "BOSCH",
        "vib": "HCS04DYR1",
        "connected": true,
        "type": "Dryer",
        "enumber": "HCS04DYR1/03",
        "haId": "BOSCH-HCS04DYR1-C80B414A484B"
      },
      {
        "name": "Oven Simulator",
        "brand": "BOSCH",
        "vib": "HCS01OVN1",
        "connected": true,
        "type": "Oven",
        "enumber": "HCS01OVN1/03",
        "haId": "BOSCH-HCS01OVN1-42DAD1C2D097"
      },
      {
        "name": "Dishwaser Simulator",
        "brand": "SIEMENS",
        "vib": "HCS02DWH1",
        "connected": true,
        "type": "Dishwasher",
        "enumber": "HCS02DWH1/03",
        "haId": "SIEMENS-HCS02DWH1-2A710AA487A0"
      },
      {
        "name": "FridgeFreezer Simulator",
        "brand": "SIEMENS",
        "vib": "HCS05FRF1",
        "connected": true,
        "type": "FridgeFreezer",
        "enumber": "HCS05FRF1/03",
        "haId": "SIEMENS-HCS05FRF1-35EF7A5B52E2"
      }
    ]
  }
}
```

## Step 2: Retrieve the Operation State

curl -X GET "https://simulator.home-connect.com/api/homeappliances/{haId}/status/BSH.Common.Status.OperationState" \ -H "Authorization: Bearer {access_token}"

[Sign in to try it out](https://developer.home-connect.com/user?destination=/docs/quickstart/step2)

Copy to clipboard

curl -X GET "https://api.home-connect.com/api/homeappliances/{haId}/status/BSH.Common.Status.OperationState" \ -H "Authorization: Bearer {access_token}"

[Try it out](https://api-docs.home-connect.com/quickstart/)

Copy to clipboard

As simple as that, you can retrieve the current operation state of your home appliance. You can read more about status information on the states page.

### Response

```json
{
  "data": {
    "key": "BSH.Common.Status.OperationState",
    "value": "BSH.Common.EnumType.OperationState.Ready"
  }
}
```

# ControllingCopied link to clipboard

Monitoring your home appliances is pretty neat. What's even more neat though is being able to control it. So to conclude the Quickstart, we're going to find out how to toggle our home appliances on/off and start a program.

## Step 1: Turn On

The power state setting of a home appliance is what tells you whether the appliance is on or off. In general, you will be able to write this setting to toggle it. Some appliances don't have that capability. For more detailed information on which appliances do, visit the power state page.

A response of`204 - No Content` is a sign the operation was successful. In that case your coffee machine should turn on and start rinsing.

curl -X PUT https://simulator.home-connect.com/api/homeappliances/{haId}/settings/BSH.Common.Setting.PowerState \ -H "Authorization: Bearer {access_token}" \ -H "Content-Type: application/vnd.bsh.sdk.v1+json" \ --data-raw '{ "data": { "key": "BSH.Common.Setting.PowerState", "value": "BSH.Common.EnumType.PowerState.On" } }'

[Sign in to try it out](https://developer.home-connect.com/user?destination=/docs/quickstart/step2)

Copy to clipboard

curl -X PUT https://api.home-connect.com/api/homeappliances/{haId}/settings/BSH.Common.Setting.PowerState \ -H "Authorization: Bearer {access_token}" \ -H "Content-Type: application/vnd.bsh.sdk.v1+json" \ --data-raw '{ "data": { "key": "BSH.Common.Setting.PowerState", "value": "BSH.Common.EnumType.PowerState.On" } }'

[Try it out](https://api-docs.home-connect.com/quickstart/)

Copy to clipboard

## Step 2: Start Program

And finally we will instruct the coffee machine to make 35ml of strong Espresso. You can find the coffee machine programs and options in detail here.

Once again, a response of`204 - No Content` means it worked. Go to your coffee machine to find yourself a freshly brewed Espresso

curl -X PUT https://simulator.home-connect.com/api/homeappliances/{haId}/programs/active \ -H "Authorization: Bearer {access_token}" \ -H "Content-Type: application/vnd.bsh.sdk.v1+json" \ --data-raw '{ "data": { "key": "ConsumerProducts.CoffeeMaker.Program.Beverage.Espresso", "options": [ { "key": "ConsumerProducts.CoffeeMaker.Option.BeanAmount", "value": "ConsumerProducts.CoffeeMaker.EnumType.BeanAmount.Strong" }, { "key": "ConsumerProducts.CoffeeMaker.Option.FillQuantity", "value": 35 } ] } }'

[Sign in to try it out](https://developer.home-connect.com/user?destination=/docs/quickstart/step2)

Copy to clipboard

curl -X PUT https://api.home-connect.com/api/homeappliances/{haId}/programs/active \ -H "Authorization: Bearer {access_token}" \ -H "Content-Type: application/vnd.bsh.sdk.v1+json" \ --data-raw '{ "data": { "key": "ConsumerProducts.CoffeeMaker.Program.Beverage.Espresso", "options": [ { "key": "ConsumerProducts.CoffeeMaker.Option.BeanAmount", "value": "ConsumerProducts.CoffeeMaker.EnumType.BeanAmount.Strong" }, { "key": "ConsumerProducts.CoffeeMaker.Option.FillQuantity", "value": 35 } ] } }'

[Try it out](https://api-docs.home-connect.com/quickstart/)

Copy to clipboard

## Conclusion

Congrats on making it to the end of the Quickstart. You now know the basics of the Home Connect API and we cannot wait to see what new applications you're coming up with!

[Next Chapter](https://api-docs.home-connect.com/general/)

[Legal Notice](https://developer.home-connect.com/legal_notice) [Data Privacy](https://developer.home-connect.com/data_privacy) [Developer Agreement](https://developer.home-connect.com/developer_agreement) [Newsletter](https://developer.home-connect.com/newsletter) [Contact](https://developer.home-connect.com/support/contact)

---

# https://api-docs.home-connect.com/general/

Home Appliances

All

Select all

Air Conditioner

Cleaning Robot

Coffee Machine

Cook Processor

Cooktop

Dishwasher

Dryer

Freezer

Fridge Freezer

Hood

Microwave

Oven

Refrigerator

Warming Drawer

Washer

Washer Dryer

Wine Cooler

- The Home Connect API
- Quickstart

- Authorization

- Monitoring

- Controlling

- Introduction
- General

- Endpoints and Data Encoding

- Best Practices

- Supported Languages

- Rate Limiting

- API Errors

- Roles
- Authorization

- Authorization Scopes

- Authorization Code Grant Flow

- Device Flow

- Refreshing an Access Token

- Authorization Errors

- Fan Speed Mode Option
- Fan Speed Percentage Option
- Air Conditioner

- Suction Power Option
- Cleaning Mode Option
- Reference Map ID Option
- Cleaning Robot

- Hot Water Temperature Option
- Coffee Milk Ratio Option
- Multiple Beverages Option
- Flow Rate Option
- Bean Container Selection Option
- Coffee Temperature Option
- Fill Quantity Option
- Bean Amount Option
- Coffee Machine

- Cooktop

- Cook Processor

- Zeolite Dry Option
- Eco Dry Option
- Hygiene Plus Option
- Extra Dry Option
- Half Load Option
- Silence on Demand Option
- VarioSpeed Plus Option
- Brilliance Dry Option
- Intensive Zone Option
- Start in Relative Option
- Dishwasher

- Drying Target Option
- Dryer

- Freezer

- Fridge Freezer

- Intensive Level Option
- Venting Level Option
- Hood

- Start In Relative Option
- Duration Option
- Microwave

- Fast Pre-heat Option
- Duration Option
- Setpoint Temperature Option
- Oven

- Refrigerator

- Warming Level Option
- Warming Drawer

- Vario Perfect Option
- i-Dos 2 Active Option
- i-Dos 1 Active Option
- Finish in Relative Option
- Spin Speed Option
- Temperature Option
- Washer

- Washer Dryer

- Wine Cooler

- Remote Control Activation State
- States

- Remote Start Allowance State

- Local Control State

- Operation State

- Door State

- Door State Bottle Cooler

- Door State Chiller

- Door State Flex Compartment

- Door State Freezer

- Door State Refrigerator

- Door State Wine Compartment

- Beverage Counters

- Battery Level

- Battery Charging State

- Charging Connection

- Camera State

- Last Selected Map

- Dust Box Inserted

- Lost

- Lifted

- Power State
- Settings

- Temperature Unit

- Liquid Volume Unit

- Child Lock

- Alarm Clock

- Cup Warmer

- Setpoint Temperature Refrigerator

- Setpoint Temperature Freezer

- Setpoint Temperature Bottle Cooler

- Setpoint Temperature Chiller

- Setpoint Temperature Wine Compartment

- Super Mode Refrigerator

- Super Mode Freezer

- Eco Mode

- Sabbath Mode

- Vacation Mode

- Fresh Mode

- Dispenser Enabled

- Door Assistant

- Door Assistant Force

- Door Assistant Timeout

- Door Assistant Trigger

- Current Map

- Names of Maps

- Cooling Light Brightness

- Cooling Light Power

- Functional Light

- Functional Light Brightness

- Functional Light Color Temperature Percent

- Functional Light Color Temperature

- Ambient Light

- Ambient Light Brightness

- Ambient Light Color

- Ambient Light Custom Color

- i-Dos 1 Base Level

- i-Dos 2 Base Level

- Introduction
- Images

- Get a list of available images

- Get a specific image

- Availability Matrix
- Events

- Program Changes

- Option Changes

- Program Progress Changes

- Program Progress Events

- Home Appliance State Changes

- Home Appliance Events

- Event Present State Enumeration

- Pause Program
- Commands

- Resume Program

- Open Door

- Partly Open Door

Exit Search

# Search Results

### Found 0 result(s) for ""

Search results are affected by your filter settings.

[Go to Developer Portal](https://developer.home-connect.com/)

[Sign In](https://developer.home-connect.com/user?destination=/docs/general/)

Home Connect Developer Program

[Sign In](https://developer.home-connect.com/user?destination=/docs/general/)

This page does NOT support Internet Explorer. Please use a modern browser like e.g. Google Chrome, Mozilla Firefox or Microsoft Edge.

General

# IntroductionCopied link to clipboard

Home Connect offers a RESTful API to control and monitor enabled home appliances. The following chapters provide details about the usage of this API. If it's your first time working with the Home Connect API, please see our Quickstart guide.

### API client based on Swagger and Postman Collections

[API client - Simulated home appliances](https://apiclient.home-connect.com/?url=https%3A//apiclient.home-connect.com/hcsdk.yaml&amp;client_id=YOUR_CLIENT_ID)

[API client - Physical home appliances](https://apiclient.home-connect.com/?url=https%3A//apiclient.home-connect.com/hcsdk-production.yaml&amp;client_id=YOUR_CLIENT_ID)

# Endpoints and Data EncodingCopied link to clipboard

### API of simulated home appliances

simulator.home-connect.com

### API of physical home appliances

api.home-connect.com or

api.home-connect.cn - This domain has to be used if you want to create an application for China. In this case please enable Sync to China in the [account settings](https://developer.home-connect.com/user/me/edit#Account_Settings) to copy all clients to China.

## Data Encoding

The Home Connect API is based on HTTPS carrier with JSON data encoding.

All JSON transfer units are encoded with the following structure:

Expand source

```json

{ // API Response Object
    "data": { ... },  // JSON Object containing the content of a successful request. Absent in case of error.
    "error": { ... }  // API Error Object containing details / reasons for the error. Absent in case of success.
}

```

# Best PracticesCopied link to clipboard

## React on home appliance state

To get the full state of all paired home appliances of a user and keep your application updated with the latest state changes, you have to:

- Open the event monitoring channel for each home appliance on [/api/homeappliances/{haId}/events](https://apiclient.home-connect.com/#!/status_events/get_events). The channel will stay open and you receive all changes of the home appliance right after they occurred. This includes any change which the user did locally on the home appliance as well as changes via the API.
- If required, request [/api/homeappliances/{haId}/images](https://apiclient.home-connect.com/#!/images/get_images) on the fridge-freezer to get the list of stored images and then request [/api/homeappliances/{haId}/images/{imagekey}](https://apiclient.home-connect.com/#!/images/get_image) for all 6 past images of interior and door camera. Thus, in total, these are 13 requests. If you also need the preview images, you have to do another 12 requests with the respective previewimagekey.
- If you want to show the currently active or selected program, request [/api/homeappliances/{haId}/programs/active](https://apiclient.home-connect.com/#!/programs/get_active_program) or [/api/homeappliances/{haId}/programs/selected](https://apiclient.home-connect.com/#!/programs/get_selected_program), respectively.
- Request [/api/homeappliances/{haId}/settings](https://apiclient.home-connect.com/#!/settings/get_settings) on each home appliance to get settings information like the current PowerState
- Request [/api/homeappliances/{haId}/status](https://apiclient.home-connect.com/#!/status_events/get_status) on each home appliance to get status information like the _RemoteControl _flag
- Call [/api/homeappliances](https://apiclient.home-connect.com/#!/default/get_home_appliances) to get the list of paired home appliances and evaluate if the home appliance is currently connected, i.e. online.

Thus, in total you need 54 requests to get the full state of all 6 supported home appliances and be informed of each change.

## Start program

In order to start a program, several pre-conditions have to be fulfilled:

- BSH.Common.Status.OperationState: The OperationState needs to be set to BSH.Common.EnumType.OperationState.Ready.
- BSH.Common.Status.LocalControlActive: The LocalControl flag needs to be set to false. It is true whenever the user operates the home appliance locally.
- BSH.Common.Status.RemoteControlStartAllowed: The RemoteStart flag needs to be set to true. It must be set on the appliance manually by the user.
- BSH.Common.Status.RemoteControlActive: The RemoteControl flag needs to be set to true. It must be set once on the appliance manually by the user.
- Connection state: The home appliance needs to be connected to the Home Connect server. The connection state can be retrieved by calling [/api/homeappliances](https://apiclient.home-connect.com/#!/default/get_home_appliances) and reading the connected flag on the respective home appliance.

If you have sent the activation command, check BSH.Common.Status.OperationState again to validate if the home appliance switched to BSH.Common.EnumType.OperationState.Run. It might happen that some problem, e.g. the water tank is empty, happened during the activation.

## Pre-heat oven

If you want to pre-heat an oven, use the program Cooking.Oven.Program.HeatingMode.PreHeating with a duration longer than the oven requires to reach the target temperature. We recommend to use a minimum of 10 minutes. The oven will start a hot air program with the selected options.

Connect to the monitoring channel for this oven and wait for the Cooking.Oven.Event.PreheatFinished event. When you receive the event, notify the user that the oven is ready.

We recommend not to use the event Cooking.Oven.Status.CurrentCavityTemperature because the temperature might not provide the necessary accuracy.

## Monitoring program progress

If you started a program on a home appliance, the home appliance will provide status updates on its event channel. Useful events are:

- Connection state: The home appliance is disconnected from the Home Connect server, e.g. due to a network error.
- BSH.Common.Status.OperationState: Use this event to reflect the oven state in your application and identify manual user interaction. For instance, if the oven switches the OperationState to_BSH.Common.EnumType.OperationState.Finished_ you can present a message to the user that the meal is ready. If the OperationState changes to_BSH.Common.EnumType.OperationState.Pause_, the user either pressed the Pause button or opened the door of the oven.

# Supported LanguagesCopied link to clipboard

The Home Connect API supports many languages in addition to English. When making a GET request, you have the ability to add the Accept-Language header in order to get all feature keys and enumeration values in the requested language.

Please note that API errors are not translated, e.g. if remote start disabled error is returned during program start.

### Supported Languages

Language tag follows the [HTTP/1.1 specification, section 3.10](http://tools.ietf.org/html/rfc2616#section-3.10).

### Example

Used Accept-Language header: fr-FR

Expand source

```json

{
    "data": {
        "key": "ConsumerProducts.CoffeeMaker.Program.Beverage.CaffeLatte",
        "options": [
            {
                "key": "ConsumerProducts.CoffeeMaker.Option.BeanAmount",
                "value": "ConsumerProducts.CoffeeMaker.EnumType.BeanAmount.Mild",
                "name": "Puissance",
                "displayvalue": "Léger"
            },
            {
                "key": "ConsumerProducts.CoffeeMaker.Option.FillQuantity",
                "value": 120,
                "unit": "ml",
                "name": "Quantité"
            }
        ],
        "name": "Café au lait"
    }
}

```

# Rate LimitingCopied link to clipboard

The Home Connect API uses the following rate limits. Please make sure not to reach the limits regularly, otherwise your client application may be blocked. At the moment two different rate limit types are supported.

## Amount-based Rate Limits

Generally if too many requests are sent, further requests are rejected with the HTTP status code 429.

The following limits are currently configured:

- 10 requests per second on average (20 requests max. burst) with leaky bucket algorithm, otherwise HTTP 429 error
- 10 event monitoring channels per client and Home Connect user account at any time (the request for further channels will be blocked)

### Example

No Retry-After header is set.

Expand source

```json

{
    "error": {
        "key": "429",
        "description": "Too many parallel monitoring connections. Maximum is 10."
    }
}

```

## Time-based Rate Limits

Generally if too many requests are sent, further requests are rejected with the HTTP status code 429. In this case, please check the Retry-After header. This states the number of seconds that you need to wait, before you try your request again.

The following limits are currently configured:

- 10 successive requests per client and Home Connect user account per 10 minutes which result in an error (more requests will be blocked for 10 minutes)
- 5 program stops per client and Home Connect user account per minute (more program stops will be blocked for one minute)
- 5 program starts per client and Home Connect user account per minute (more program starts will be blocked for one minute)
- 50 requests per client and Home Connect user account per minute (more requests will be blocked for one minute)
- 1000 requests per client and Home Connect user account per day If the quota is reached, additional requests may be blocked. Thus, do not query for state information but use the monitoring function instead, and start/stop programs with care. Furthermore, only one monitoring channel per device per home appliance is allowed.
- 10 token refresh per minute and 100 token refresh per day

### Example

Retry-After header is set to 52.

Expand source

```json

{
    "error": {
        "key": "429",
        "description": "The rate limit \"5 start program calls in 1 minute\" was reached. Requests are blocked during the remaining period of 52 seconds."
    }
}

```

# API ErrorsCopied link to clipboard

The Home Connect API returns appropriate HTTP status codes for every request.

Errors may have a JSON payload with the following structure:

Expand source

```json

{ // API Response Object
    "error": { // API Error Object
        "key": "...", // A system wide per error unique key
        "description": "..." // A human readable, English description about the reasons of the error
    }
}
```

### Error Cases

[Next Chapter](https://api-docs.home-connect.com/authorization/)

[Legal Notice](https://developer.home-connect.com/legal_notice) [Data Privacy](https://developer.home-connect.com/data_privacy) [Developer Agreement](https://developer.home-connect.com/developer_agreement) [Newsletter](https://developer.home-connect.com/newsletter) [Contact](https://developer.home-connect.com/support/contact)

---

# https://developer.home-connect.com/docs/authorization/flow

Home Appliances

All

Select all

Air Conditioner

Cleaning Robot

Coffee Machine

Cook Processor

Cooktop

Dishwasher

Dryer

Freezer

Fridge Freezer

Hood

Microwave

Oven

Refrigerator

Warming Drawer

Washer

Washer Dryer

Wine Cooler

- The Home Connect API
- Quickstart

- Authorization

- Monitoring

- Controlling

- Introduction
- General

- Endpoints and Data Encoding

- Best Practices

- Supported Languages

- Rate Limiting

- API Errors

- Roles
- Authorization

- Authorization Scopes

- Authorization Code Grant Flow

- Device Flow

- Refreshing an Access Token

- Authorization Errors

- Fan Speed Mode Option
- Fan Speed Percentage Option
- Air Conditioner

- Suction Power Option
- Cleaning Mode Option
- Reference Map ID Option
- Cleaning Robot

- Hot Water Temperature Option
- Coffee Milk Ratio Option
- Multiple Beverages Option
- Flow Rate Option
- Bean Container Selection Option
- Coffee Temperature Option
- Fill Quantity Option
- Bean Amount Option
- Coffee Machine

- Cooktop

- Cook Processor

- Zeolite Dry Option
- Eco Dry Option
- Hygiene Plus Option
- Extra Dry Option
- Half Load Option
- Silence on Demand Option
- VarioSpeed Plus Option
- Brilliance Dry Option
- Intensive Zone Option
- Start in Relative Option
- Dishwasher

- Drying Target Option
- Dryer

- Freezer

- Fridge Freezer

- Intensive Level Option
- Venting Level Option
- Hood

- Start In Relative Option
- Duration Option
- Microwave

- Fast Pre-heat Option
- Duration Option
- Setpoint Temperature Option
- Oven

- Refrigerator

- Warming Level Option
- Warming Drawer

- Vario Perfect Option
- i-Dos 2 Active Option
- i-Dos 1 Active Option
- Finish in Relative Option
- Spin Speed Option
- Temperature Option
- Washer

- Washer Dryer

- Wine Cooler

- Remote Control Activation State
- States

- Remote Start Allowance State

- Local Control State

- Operation State

- Door State

- Door State Bottle Cooler

- Door State Chiller

- Door State Flex Compartment

- Door State Freezer

- Door State Refrigerator

- Door State Wine Compartment

- Beverage Counters

- Battery Level

- Battery Charging State

- Charging Connection

- Camera State

- Last Selected Map

- Dust Box Inserted

- Lost

- Lifted

- Power State
- Settings

- Temperature Unit

- Liquid Volume Unit

- Child Lock

- Alarm Clock

- Cup Warmer

- Setpoint Temperature Refrigerator

- Setpoint Temperature Freezer

- Setpoint Temperature Bottle Cooler

- Setpoint Temperature Chiller

- Setpoint Temperature Wine Compartment

- Super Mode Refrigerator

- Super Mode Freezer

- Eco Mode

- Sabbath Mode

- Vacation Mode

- Fresh Mode

- Dispenser Enabled

- Door Assistant

- Door Assistant Force

- Door Assistant Timeout

- Door Assistant Trigger

- Current Map

- Names of Maps

- Cooling Light Brightness

- Cooling Light Power

- Functional Light

- Functional Light Brightness

- Functional Light Color Temperature Percent

- Functional Light Color Temperature

- Ambient Light

- Ambient Light Brightness

- Ambient Light Color

- Ambient Light Custom Color

- i-Dos 1 Base Level

- i-Dos 2 Base Level

- Introduction
- Images

- Get a list of available images

- Get a specific image

- Availability Matrix
- Events

- Program Changes

- Option Changes

- Program Progress Changes

- Program Progress Events

- Home Appliance State Changes

- Home Appliance Events

- Event Present State Enumeration

- Pause Program
- Commands

- Resume Program

- Open Door

- Partly Open Door

Exit Search

# Search Results

### Found 0 result(s) for ""

Search results are affected by your filter settings.

[Go to Developer Portal](https://developer.home-connect.com/)

[Sign In](https://developer.home-connect.com/user?destination=/docs/authorization/)

Home Connect Developer Program

[Sign In](https://developer.home-connect.com/user?destination=/docs/authorization/)

This page does NOT support Internet Explorer. Please use a modern browser like e.g. Google Chrome, Mozilla Firefox or Microsoft Edge.

Authorization

# RolesCopied link to clipboard

The Home Connect API uses the [OAuth2](https://oauth.net/2/) standard as defined in [RFC 6749](https://tools.ietf.org/html/rfc6749) in order to grant 3rd party access to home appliances which are paired to a Home Connect user account. Every request has to be authorized by an access token as defined in [RFC 6750](https://tools.ietf.org/html/rfc6750).

User (Resource Owner)

The owner of the home appliance. The home appliance must be paired to the user's Home Connect account.

Resource Server

The Home Connect system which enables the access to the user's home appliances.

Application (Client)

A 3rd party application with the intention to monitor or control user's home appliances.

Authorization Server

The Home Connect authorization server which issues access tokens to the client.

# Authorization ScopesCopied link to clipboard

For all requests on the Home Connect API at least the scope IdentifyAppliance is required.

Furthermore, you can select a set of rows, columns or cells from the following matrix. If you choose a row all cells of this row are included. If you choose, for instance, Dishwasher, then you also get Dishwasher-Monitor, Dishwasher-Control and Dishwasher-Settings. The same inclusion applies to columns.

Note that you should always choose the minimum required set of scopes which is required by your application. This increases the acceptance by your customers.

All available scopes are listed in the following:

# Authorization Code Grant FlowCopied link to clipboard

The Home Connect API supports the OAuth2 [Authorization Code Grant Flow](https://tools.ietf.org/html/rfc6749#section-4.1) as shown in the figure below:

Before you can start with the authorization of your application, you need to [register your application](https://developer.home-connect.com/applications) in the developer portal first. After registration, you get a client ID. You should generate one client ID per application.

# Authorization Endpoint

## Authorization Request

### HTTP Method

GET

### URL

[https://api.home-connect.com/security/oauth/authorize](https://api.home-connect.com/security/oauth/authorize)

### Query Parameters

### Example

Expand source

```html
?client_id={client_id}&redirect_uri={redirect_uri}&response_type=code&scope={scope}&state={state}
```

## Authorization Response

The request will return a HTML login page which has to be presented to the user. When the user presses Login, a HTML grant page is returned. This page informs the user about the requested scope. If the user grants access, an HTTP 302 redirect to the redirect_uri is returned which includes the authorization code as request parameter.

### HTTP Status Code

### Response Header

- Content-Type: text/html

### Query Parameters

### Exemplary Redirection

Expand source

```html
?code={code}&grant_type=authorization_code
```

# Access Token Endpoint

## Access Token Request

### HTTP Method

POST

### URL

[https://api.home-connect.com/security/oauth/token](https://api.home-connect.com/security/oauth/token)

### Request Header

- Content-Type: application/x-www-form-urlencoded

### Body Parameters

### Example

Expand source

```html
client_id={client_id}&client_secret={client_secret}&redirect_uri={redirect_uri}&grant_type=authorization_code&code={code}
```

## Access Token Response

The request will return the access token and a refresh token in the HTTP body.

### HTTP Status Code

### Response Header

- Content-Type: application/json

### Response Parameters

### Example

Expand source

```json

{
    "id_token": "{id_token}",
    "access_token": "{access_token}",
    "expires_in": 86400,
    "scope": "{scope}",
    "refresh_token": "{refresh_token}",
    "token_type": "Bearer"
}
```

# Device FlowCopied link to clipboard

The Home Connect API supports the OAuth2 [Device Flow](https://tools.ietf.org/html/draft-ietf-oauth-device-flow-09) as shown in the figure below:

Before you can start with the authorization of your application, you need to [register your application](https://developer.home-connect.com/applications) in the developer portal first. After registration, you get a client ID. You should generate one client ID per client.

# Device Authorization Endpoint

## Device Authorization Request

### HTTP Method

POST

### URL

[https://api.home-connect.com/security/oauth/device_authorization](https://api.home-connect.com/security/oauth/device_authorization)

### Request Header

- Content-Type: application/x-www-form-urlencoded

### Body Parameters

### Example

Expand source

```html
client_id={client_id}&scope={scope}
```

## Device Authorization Response

The request will return the device code and user code in the HTTP body.

### HTTP Status Code

### Response Header

- Content-Type: application/json

### Response Parameters

### Example

Expand source

```json

{
    "device_code": "{device_code}",
    "user_code": "{user_code}",
    "verification_uri": "{verification_uri}",
    "verification_uri_complete": "{verification_uri}?user_code={device_code}",
    "expires_in" : 300,
    "interval": 5
}
```

# User Interaction

see [Section 3.3 of Device Flow](https://tools.ietf.org/html/draft-ietf-oauth-device-flow-10#section-3.3)

# Access Token Endpoint

## Device Access Token Request

After displaying instructions to the user, the client can start querying an access token by using this endpoint. In addition to the error codes defined in [Section 5.2 of [RFC6749]](https://tools.ietf.org/html/rfc6749#section-5.2), the following error codes are specified by the device flow for use in token endpoint responses:

- expired_token: device_code has expired. The client SHOULD stop sending requests to this endpoint, it will need to make a new Device Authorization Request.
- slow_down: client is polling too quickly and SHOULD back off at a reasonable rate (see returned interval).
- access_denied: end-user denied the authorization request. The client SHOULD stop sending requests to this endpoint.
- authorization_pending: authorization request is still pending as the end-user hasn't yet completed the user interaction steps. The client SHOULD repeat the Access Token Request to the token endpoint.

### HTTP Method

POST

### URL

[https://api.home-connect.com/security/oauth/token](https://api.home-connect.com/security/oauth/token)

### Request Header

- Content-Type: application/x-www-form-urlencoded

### Body Parameters

### Example

Expand source

```html
grant_type=device_code&device_code={device_code}&client_id={client_id}
```

## Device Access Token Response

The request will return the access token and a refresh token in the HTTP body.

### HTTP Status Code

### Response Header

- Content-Type: application/json

### Response Parameters

### Example

Expand source

```json

{
    "id_token": "{id_token}",
    "access_token": "{access_token}",
    "expires_in": 86400
    "scope": "{scope}",
    "refresh_token": "{refresh_token}",
    "token_type": "Bearer"
}
```

# Refreshing an Access TokenCopied link to clipboard

Due to the limited access token lifetime of 86400 seconds (24 hours), the client has to request a new access token as soon as the access token has expired. This can be done by using the following token endpoint.

# Access Token Endpoint

## Access Token Refresh Request

### HTTP Method

POST

### URL

[https://api.home-connect.com/security/oauth/token](https://api.home-connect.com/security/oauth/token)

### Request Header

- Content-Type: application/x-www-form-urlencoded

### Body Parameters

Expand source

```html

grant_type=refresh_token&refresh_token={refresh_token}&client_secret={client_secret}

```

## Access Token Refresh Response

The request will return the new access token in the HTTP body.

### HTTP Status Code

### Response Header

- Content-Type: application/json

### Response Parameters

### Example

Expand source

```json

{
    "id_token": "{id_token}",
    "access_token": "{access_token}",
    "expires_in": 86400,
    "scope": "{scope}",
    "refresh_token": "{refresh_token}",
    "token_type": "Bearer"
}
```

# Authorization ErrorsCopied link to clipboard

In the following, the possible authorization errors are explained.

# (Device) Authorization Endpoint

### HTTP Status Codes

### Error Cases

### Redirection Example

Expand source

```html
<redirect_uri>?error=access_denied&error_description=login+aborted+by+the+user
```

### JSON Example

Expand source

```json

{
    "error": "unauthorized_client",
    "error_description": "request rejected by client authorization authority (developer portal)"
}
```

# Access Token Endpoint

### HTTP Status Codes

### Error Cases

### Example

Expand source

```json

{
    "error": "invalid_grant",
    "error_description": "invalid refresh_token"
}
```

[Next Chapter](https://developer.home-connect.com/programs-and-options/)

[Legal Notice](https://developer.home-connect.com/legal_notice) [Data Privacy](https://developer.home-connect.com/data_privacy) [Developer Agreement](https://developer.home-connect.com/developer_agreement) [Newsletter](https://developer.home-connect.com/newsletter) [Contact](https://developer.home-connect.com/support/contact)

---

# https://developer.home-connect.com/docs/api/oven

Log in | Home Connect Developer Program

Sign Up / Sign In

Become a Home Connect Developer today. Create your developer account and get access to Home Connect features.

Sign in to your account

Email or username

Password

[Forgot password?](https://developer.home-connect.com/user/password)

or

## App Download

The whole world of Home Connect for your smartphone and tablet.

## FAQ

Do you want to know more? Then visit our FAQ section.

[FAQ for Developers](https://developer.home-connect.com/support/faq)

## Contact

Any questions? We are glad to help you.

[Contact](https://developer.home-connect.com/support/contact)

## Newsletter

Stay informed on our latest news.

[Subscribe Now](https://developer.home-connect.com/newsletters)

# Overview

Application for calculating Isothem 500 method for concrete structures according to **1992-1-2**

# Functional requirements

- calculations according to 1992-1-2
- user should be able to select available temperature curves and material curves
- there should be drawing area allowing user to draw
  - any section should be possible to draw
  - reinforcement bars should be possible to draw
  - editing drawing should not be allowed when calculations are being run
- there should be chart representing current temperature and current time for selected temprature and material curves

# Technical requirements

- optimus UI used primarly for styling
- grids and positioning should be done using tailwind-grid
- preferer using optimus ui styling over tailwind over creating own rules
- calculations
  - calculations run using finite differential method
  - calculations should be done in asynchronus way using web worker
  - only one calculations at the time
  - communication with the main UI thread should be done through dedicated Service saving data to indexed DB
  - UI thread during calculations should check for changes in Indexed DB using dedicated service
- UI
  - ui should be split into two equal parts
  - left part should be dedicated to drawing
    - drawing area should have screen height always and no scroll
    - user should be able to move drawing and zoom in and zoom out
    - there should be tool to center the drawing in the screen, 10% margin should be applied at all edges
    - there should be edit mode
      - when in edit mode then start calculations and changign input data should not be possible
      - in edit mode user should be able to draw any section using mouse
      - there should be tooltip showing current coordinate of the mouse in drawing coordinate system
      - there should be grid drawn
      - when editing mouse should be snapped to nerest grid point
      - only integer values are allowed as grid. No decimal points.
      - there should be toolbar with all available tools
      - there should be possibility to select edges which are fire exposed
        - selecting edges should be using left click, right click should deselect
        - confirmation using toaster should be provided
  - right panel should be dedicated to input data and showing results
    - on top there should be buttons to start/stop calculations
    - there should be form for input for user with calculation details provided by user
      - when calculations are running then forms for input should be disabled
    - there should be area with current results
      - it should show charts with curvers and current temperature/time
      - it show table with temerature in each reinforcement bar
